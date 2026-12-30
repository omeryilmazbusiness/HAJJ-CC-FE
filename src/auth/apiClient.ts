import { API_BASE_URL } from '../api/base';
import { remember } from './returned';
import { tokenStore } from './tokenStore';
import {
  AuthApiError,
  type AuthErrorCode,
  type TokensResponse,
  type UserProfile,
} from './types';

export const TENANT_SLUG = (import.meta.env.VITE_TENANT_SLUG ?? 'emaar')
  .trim()
  .toLowerCase();
export const REQUIRED_PROFILE = (import.meta.env.VITE_REQUIRED_PROFILE ?? 'GPM')
  .trim()
  .toUpperCase();

const REQUEST_TIMEOUT_MS = 15_000;

/** RFC 9457, as the backend writes every refusal. */
interface BackendErrorBody {
  code?: string;
  detail?: string;
  errors?: Record<string, string>;
}

const KNOWN_ERROR_CODES = new Set<AuthErrorCode>([
  'invalid_credentials',
  'invalid_token',
  'invalid_refresh_token',
  'token_stale',
  'password_change_required',
  'password_invalid',
  'current_password_incorrect',
  'rate_limited',
  'profile_not_authorized',
  'tenant_mismatch',
  'network_error',
  'timeout',
  'unknown_error',
]);

function mapErrorCode(rawCode: string | undefined, status: number): AuthErrorCode {
  if (status === 429) return 'rate_limited';
  if (rawCode && KNOWN_ERROR_CODES.has(rawCode as AuthErrorCode)) {
    return rawCode as AuthErrorCode;
  }
  if (status === 401) return 'invalid_token';
  return 'unknown_error';
}

function parseRetryAfter(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const seconds = Number.parseInt(headerValue, 10);
  if (Number.isFinite(seconds) && seconds > 0) {
    return seconds;
  }
  const dateMs = Date.parse(headerValue);
  if (Number.isFinite(dateMs)) {
    const delta = Math.ceil((dateMs - Date.now()) / 1000);
    return delta > 0 ? delta : undefined;
  }
  return undefined;
}

function buildDeviceName(): string {
  if (typeof navigator === 'undefined') return 'EMAAR Web Console';
  const ua = navigator.userAgent;
  const browser = ua.includes('Edg/')
    ? 'Edge'
    : ua.includes('Chrome/')
      ? 'Chrome'
      : ua.includes('Firefox/')
        ? 'Firefox'
        : ua.includes('Safari/')
          ? 'Safari'
          : 'Browser';
  const os = ua.includes('Windows')
    ? 'Windows'
    : ua.includes('Mac OS')
      ? 'macOS'
      : ua.includes('Linux')
        ? 'Linux'
        : 'Web';
  return `EMAAR Console (${browser} / ${os})`;
}

async function rawRequest<T>(
  path: string,
  options: {
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    accessToken?: string | null;
  },
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Tenant': TENANT_SLUG,
  };

  // A file goes as it is; everything else is JSON.
  const file = options.body instanceof Blob ? options.body : undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = file?.type ?? 'application/json';
  }
  if (options.accessToken) {
    headers.Authorization = `Bearer ${options.accessToken}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method,
      headers,
      body: file ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: controller.signal,
    });
  } catch (err) {
    window.clearTimeout(timeoutId);
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new AuthApiError('timeout', 'Request timed out.', 0);
    }
    throw new AuthApiError('network_error', 'Unable to reach authentication server.', 0);
  } finally {
    window.clearTimeout(timeoutId);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  let parsed: unknown = null;
  const contentType = response.headers.get('content-type') ?? '';
  // Refusals come as application/problem+json.
  if (/\bjson\b/.test(contentType)) {
    try {
      parsed = await response.json();
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const errBody = (parsed ?? {}) as BackendErrorBody;
    const code = mapErrorCode(errBody.code, response.status);
    throw new AuthApiError(
      code,
      errBody.detail || `Request failed (${response.status}).`,
      response.status,
      {
        retryAfterSeconds: parseRetryAfter(response.headers.get('retry-after')),
        fields: errBody.errors,
        serverCode: errBody.code,
      },
    );
  }

  return parsed as T;
}

// Single-flight refresh lock prevents concurrent rotation races
let refreshInFlight: Promise<TokensResponse> | null = null;

export async function refreshSessionTokens(): Promise<TokensResponse> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  const refreshToken = tokenStore.getRefreshToken();
  if (!refreshToken) {
    throw new AuthApiError('invalid_refresh_token', 'No refresh token.', 401);
  }

  const rememberDevice = tokenStore.isRemembered();

  refreshInFlight = rawRequest<TokensResponse>('/api/v1/auth/refresh', {
    method: 'POST',
    body: { refresh_token: refreshToken },
  })
    .then((tokens) => {
      tokenStore.setSession({
        accessToken: tokens.access_token,
        accessExpiresAt: tokens.access_expires_at,
        refreshToken: tokens.refresh_token,
        passwordChangeRequired: tokens.password_change_required,
        rememberDevice,
      });
      return tokens;
    })
    .catch((err) => {
      tokenStore.clear(false);
      throw err;
    })
    .finally(() => {
      refreshInFlight = null;
    });

  return refreshInFlight;
}

/** A request of the person signed in; an expired token is renewed once. */
export async function authenticatedRequest<T>(
  path: string,
  options: { method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown },
): Promise<T> {
  let token = tokenStore.getAccessToken();
  if (!token) {
    const refreshed = await refreshSessionTokens();
    token = refreshed.access_token;
  }

  try {
    return await rawRequest<T>(path, { ...options, accessToken: token });
  } catch (err) {
    if (
      err instanceof AuthApiError &&
      err.status === 401 &&
      (err.code === 'invalid_token' || err.code === 'token_stale') &&
      tokenStore.getRefreshToken()
    ) {
      const refreshed = await refreshSessionTokens();
      return rawRequest<T>(path, {
        ...options,
        accessToken: refreshed.access_token,
      });
    }
    throw err;
  }
}

export function assertAuthorizedGpmProfile(profile: UserProfile): void {
  if (profile.tenant?.slug?.toLowerCase() !== TENANT_SLUG) {
    throw new AuthApiError(
      'tenant_mismatch',
      'Account does not belong to EMAAR tenant.',
      403,
    );
  }

  const hasGpmProfile = profile.roles.some(
    (grant) => grant.role_name.trim().toUpperCase() === REQUIRED_PROFILE,
  );

  if (!hasGpmProfile) {
    throw new AuthApiError(
      'profile_not_authorized',
      'Only the GPM profile is permitted to access this command center.',
      403,
    );
  }
}

export type SupportTopic = 'problem' | 'question' | 'idea' | 'account';

/** Resolves once the mail to the support team was accepted. The same id is delivered only once. */
export function sendSupportMessage(body: { id: string; topic: SupportTopic; message: string; screen: string }): Promise<void> {
  return authenticatedRequest<void>('/api/v1/support/messages', { method: 'POST', body });
}

export type SsoProvider = 'microsoft' | 'google' | 'oidc';
export interface SignInOptions { password_reset: boolean; sso_provider: SsoProvider | null }

/** Keeps the tokens of a new session, unless its person may not use this app. */
async function enter(tokens: TokensResponse, rememberDevice: boolean): Promise<{ tokens: TokensResponse; profile: UserProfile }> {
  tokenStore.setSession({
    accessToken: tokens.access_token,
    accessExpiresAt: tokens.access_expires_at,
    refreshToken: tokens.refresh_token,
    passwordChangeRequired: tokens.password_change_required,
    rememberDevice,
  });

  try {
    const profile = await rawRequest<UserProfile>('/api/v1/me', {
      method: 'GET',
      accessToken: tokens.access_token,
    });
    assertAuthorizedGpmProfile(profile);
    return { tokens, profile };
  } catch (err) {
    // Immediately revoke the server session if profile/tenant verification fails
    await rawRequest<void>('/api/v1/auth/logout', {
      method: 'POST',
      accessToken: tokens.access_token,
    }).catch(() => {});
    tokenStore.clear(false);
    throw err;
  }
}

export const authApi = {
  /** What the sign-in page can offer. */
  options: () => rawRequest<SignInOptions>('/api/v1/auth/options', { method: 'GET' }),

  forgotPassword: (identifier: string, locale: string) =>
    rawRequest<void>('/api/v1/auth/password/forgot', { method: 'POST', body: { identifier, locale } }),

  resetPassword: (token: string, newPassword: string, locale: string) =>
    rawRequest<void>('/api/v1/auth/password/reset', { method: 'POST', body: { token, new_password: newPassword, locale } }),

  /** Leaves for the identity provider of the company; App goes on when it sends the browser back. */
  async leaveForSso(rememberDevice: boolean): Promise<void> {
    const s = await rawRequest<{ authorization_url: string; state: string; token: string }>('/api/v1/auth/sso/start', {
      method: 'POST',
      body: { remember_device: rememberDevice },
    });
    if (!/^https?:$/.test(new URL(s.authorization_url).protocol)) throw new AuthApiError('unknown_error', 'Unusable address.', 0);
    remember(s.state, s.token, rememberDevice);
    window.location.assign(s.authorization_url);
  },

  async finishSso(params: { token: string; state: string; code: string; rememberDevice: boolean }) {
    const tokens = await rawRequest<TokensResponse>('/api/v1/auth/sso/finish', {
      method: 'POST',
      body: { token: params.token, state: params.state, code: params.code, device_name: buildDeviceName() },
    });
    return enter(tokens, params.rememberDevice);
  },

  async login(params: {
    identifier: string;
    password: string;
    rememberDevice: boolean;
  }): Promise<{ tokens: TokensResponse; profile: UserProfile }> {
    const tokens = await rawRequest<TokensResponse>('/api/v1/auth/login', {
      method: 'POST',
      body: {
        identifier: params.identifier.trim(),
        password: params.password,
        remember_device: params.rememberDevice,
        device_name: buildDeviceName(),
      },
    });

    return enter(tokens, params.rememberDevice);
  },

  async fetchProfile(): Promise<UserProfile> {
    const profile = await authenticatedRequest<UserProfile>('/api/v1/me', {
      method: 'GET',
    });
    assertAuthorizedGpmProfile(profile);
    return profile;
  },

  async changePassword(params: {
    currentPassword: string;
    newPassword: string;
  }): Promise<void> {
    await authenticatedRequest<void>('/api/v1/auth/password/change', {
      method: 'POST',
      body: {
        current_password: params.currentPassword,
        new_password: params.newPassword,
      },
    });
  },

  async logout(): Promise<void> {
    const token = tokenStore.getAccessToken();
    try {
      if (token) {
        await rawRequest<void>('/api/v1/auth/logout', {
          method: 'POST',
          accessToken: token,
        });
      }
    } catch {
      // Best-effort server revocation; local session must always clear
    } finally {
      tokenStore.clear(true);
    }
  },

  async logoutAll(): Promise<void> {
    const token = tokenStore.getAccessToken();
    try {
      if (token) {
        await rawRequest<void>('/api/v1/auth/logout-all', {
          method: 'POST',
          accessToken: token,
        });
      }
    } catch {
      // Best-effort server revocation; local session must always clear
    } finally {
      tokenStore.clear(true);
    }
  },
};
