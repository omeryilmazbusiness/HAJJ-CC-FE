import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { authApi, refreshSessionTokens } from './apiClient';
import { onSettings, settings } from '../shell/settings/store';
import { tokenStore } from './tokenStore';
import { opened } from './returned';
import { AuthApiError, type UserProfile } from './types';

export type AuthPhase =
  | 'initializing'
  | 'unauthenticated'
  | 'password_change_required'
  | 'authenticated';

interface AuthContextValue {
  phase: AuthPhase;
  user: UserProfile | null;
  /** The user has just signed in here; false when a session was restored, as after a reload. */
  signedIn: boolean;
  /** Why the sign-in with the company account has not worked; empty otherwise. */
  ssoFault: string;
  login: (params: {
    identifier: string;
    password: string;
    rememberDevice: boolean;
  }) => Promise<void>;
  completePasswordChange: (params: {
    currentPassword: string;
    newPassword: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  /** The photo of the user has another address, or none any more. */
  showPhoto: (url: string) => void;
  /** Asks for an address of the photo that works. */
  renewPhoto: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** The longest time without activity; the settings can only make it shorter. */
export const IDLE_TIMEOUT_MINUTES = Math.max(
  5,
  Number.parseInt(import.meta.env.VITE_IDLE_TIMEOUT_MINUTES ?? '30', 10) || 30,
);
const IDLE_TIMEOUT_MS = IDLE_TIMEOUT_MINUTES * 60 * 1000;
const REFRESH_LEAD_MS = 60_000;

/** The way back from the identity provider is gone once, however often React asks. */
let finishing: ReturnType<typeof authApi.finishSso> | null = null;
function finishSso(back: NonNullable<typeof opened.back>) {
  if (back.cancelled) return Promise.reject(new AuthApiError('unknown_error', '', 0, { serverCode: 'sso_cancelled' }));
  // Another browser has started it, or it took too long.
  if (!back.leaving || !back.code) return Promise.reject(new AuthApiError('unknown_error', '', 0, { serverCode: 'sso_failed' }));
  return (finishing ??= authApi.finishSso({ token: back.leaving.token, state: back.state, code: back.code, rememberDevice: back.leaving.remember }));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<AuthPhase>('initializing');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [ssoFault, setSsoFault] = useState('');
  const refreshTimerRef = useRef<number | null>(null);
  const idleTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (refreshTimerRef.current !== null) {
      window.clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  }, []);

  const scheduleSilentRefresh = useCallback(() => {
    if (refreshTimerRef.current !== null) {
      window.clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }

    const expiresAtMs = tokenStore.getAccessExpiresAtMs();
    if (!expiresAtMs || !tokenStore.getRefreshToken()) return;

    const delay = Math.max(5_000, expiresAtMs - Date.now() - REFRESH_LEAD_MS);
    refreshTimerRef.current = window.setTimeout(async () => {
      try {
        await refreshSessionTokens();
        scheduleSilentRefresh();
      } catch {
        clearTimers();
        setUser(null);
        setPhase('unauthenticated');
      }
    }, delay);
  }, [clearTimers]);

  // Restore existing session silently on initial mount
  useEffect(() => {
    let active = true;

    async function restore() {
      if (opened.back) {
        try {
          const { profile } = await finishSso(opened.back);
          if (!active) return;
          setUser(profile);
          setSignedIn(true);
          setPhase('authenticated');
          scheduleSilentRefresh();
        } catch (e) {
          if (!active) return;
          setSsoFault(e instanceof AuthApiError ? (e.serverCode ?? e.code) : 'sso_failed');
          setPhase('unauthenticated');
        }
        return;
      }
      if (!tokenStore.getRefreshToken()) {
        if (active) setPhase('unauthenticated');
        return;
      }

      try {
        const tokens = await refreshSessionTokens();
        const profile = await authApi.fetchProfile();
        if (!active) return;

        setUser(profile);
        if (tokens.password_change_required || profile.password_change_required) {
          setPhase('password_change_required');
        } else {
          setPhase('authenticated');
        }
        scheduleSilentRefresh();
      } catch {
        tokenStore.clear(false);
        if (active) {
          setUser(null);
          setPhase('unauthenticated');
        }
      }
    }

    void restore();
    return () => {
      active = false;
    };
  }, [scheduleSilentRefresh]);

  // Cross-tab logout listener
  useEffect(() => {
    return tokenStore.onRemoteLogout(() => {
      clearTimers();
      setUser(null);
      setPhase('unauthenticated');
    });
  }, [clearTimers]);

  const logout = useCallback(async () => {
    clearTimers();
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      setPhase('unauthenticated');
    }
  }, [clearTimers]);

  const logoutAll = useCallback(async () => {
    clearTimers();
    try {
      await authApi.logoutAll();
    } finally {
      setUser(null);
      setPhase('unauthenticated');
    }
  }, [clearTimers]);

  // Idle inactivity timeout while signed in
  useEffect(() => {
    if (phase !== 'authenticated' && phase !== 'password_change_required') {
      return;
    }

    const resetIdleTimer = () => {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
      }
      idleTimerRef.current = window.setTimeout(() => {
        void logout();
      }, Math.min(IDLE_TIMEOUT_MS, settings().idle * 60_000));
    };

    const events: (keyof WindowEventMap)[] = [
      'pointerdown',
      'keydown',
      'scroll',
      'touchstart',
    ];
    events.forEach((evt) => window.addEventListener(evt, resetIdleTimer, { passive: true }));
    resetIdleTimer();
    const off = onSettings(resetIdleTimer);

    return () => {
      off();
      events.forEach((evt) => window.removeEventListener(evt, resetIdleTimer));
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
    };
  }, [phase, logout]);

  const login = useCallback(
    async (params: {
      identifier: string;
      password: string;
      rememberDevice: boolean;
    }) => {
      const { tokens, profile } = await authApi.login(params);
      setUser(profile);
      setSignedIn(true);
      if (tokens.password_change_required || profile.password_change_required) {
        setPhase('password_change_required');
      } else {
        setPhase('authenticated');
      }
      scheduleSilentRefresh();
    },
    [scheduleSilentRefresh],
  );

  const completePasswordChange = useCallback(
    async (params: { currentPassword: string; newPassword: string }) => {
      await authApi.changePassword(params);
      // Backend revokes old tokens on password change; sign in again with new password
      const identifier = user?.email ?? user?.phone ?? '';
      if (!identifier) {
        await logout();
        return;
      }
      const { profile } = await authApi.login({
        identifier,
        password: params.newPassword,
        rememberDevice: tokenStore.isRemembered(),
      });
      setUser(profile);
      setSignedIn(true);
      setPhase('authenticated');
      scheduleSilentRefresh();
    },
    [user, logout, scheduleSilentRefresh],
  );

  const showPhoto = useCallback((url: string) => setUser((u) => u && { ...u, photo_url: url || null }), []);
  const renewedAt = useRef(0);
  const renewPhoto = useCallback(() => {
    // When the storage does not answer, the next address will not help either.
    if (Date.now() - renewedAt.current < 60_000) return;
    renewedAt.current = Date.now();
    authApi.fetchProfile().then((p) => setUser((u) => (u?.id === p.id ? { ...u, photo_url: p.photo_url } : u)), () => undefined);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      phase,
      user,
      signedIn,
      ssoFault,
      login,
      completePasswordChange,
      logout,
      logoutAll,
      showPhoto,
      renewPhoto,
    }),
    [phase, user, signedIn, ssoFault, login, completePasswordChange, logout, logoutAll, showPhoto, renewPhoto],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
