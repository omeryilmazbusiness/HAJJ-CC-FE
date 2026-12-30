export interface TokensResponse {
  access_token: string;
  token_type: 'Bearer';
  access_expires_at: string;
  refresh_token: string;
  refresh_expires_at: string;
  password_change_required: boolean;
}

export interface RoleGrant {
  id: string;
  role_id: string;
  role_name: string;
  level: number;
  scope_type: string;
  scope_id: string | null;
  sector_id: string | null;
  region_id: string | null;
  camp_id: string | null;
  tent_id: string | null;
}

export interface TenantInfo {
  slug: string;
  name: string;
}

export interface UserProfile {
  id: string;
  email: string | null;
  phone: string | null;
  full_name: string;
  /** Works for a quarter of an hour. */
  photo_url: string | null;
  status: string;
  password_change_required: boolean;
  scope_version: number;
  tenant: TenantInfo;
  roles: RoleGrant[];
  permissions: string[];
}

export type AuthErrorCode =
  | 'invalid_credentials'
  | 'invalid_token'
  | 'invalid_refresh_token'
  | 'token_stale'
  | 'password_change_required'
  | 'password_invalid'
  | 'current_password_incorrect'
  | 'rate_limited'
  | 'profile_not_authorized'
  | 'tenant_mismatch'
  | 'network_error'
  | 'timeout'
  | 'unknown_error';

export class AuthApiError extends Error {
  readonly code: AuthErrorCode;
  readonly status: number;
  readonly retryAfterSeconds?: number;
  readonly fields?: Record<string, string>;
  /** The code as the backend sent it, such as region_code_taken. */
  readonly serverCode?: string;

  constructor(
    code: AuthErrorCode,
    message: string,
    status: number,
    options?: {
      retryAfterSeconds?: number;
      fields?: Record<string, string>;
      serverCode?: string;
    },
  ) {
    super(message);
    this.name = 'AuthApiError';
    this.code = code;
    this.status = status;
    this.retryAfterSeconds = options?.retryAfterSeconds;
    this.fields = options?.fields;
    this.serverCode = options?.serverCode;
  }
}
