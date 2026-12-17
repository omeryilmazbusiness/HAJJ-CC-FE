const REFRESH_TOKEN_KEY = 'hajj360_rt';
const REMEMBER_FLAG_KEY = 'hajj360_remember';
const AUTH_CHANNEL_NAME = 'hajj360_auth_sync';

interface MemoryTokens {
  accessToken: string | null;
  accessExpiresAtMs: number;
  passwordChangeRequired: boolean;
}

// Access token lives strictly in closure memory (never written to Web Storage)
// to minimize exposure to XSS storage exfiltration.
const memory: MemoryTokens = {
  accessToken: null,
  accessExpiresAtMs: 0,
  passwordChangeRequired: false,
};

let channel: BroadcastChannel | null = null;
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
}

function safeGet(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(storage: Storage, key: string, value: string): void {
  try {
    storage.setItem(key, value);
  } catch {
    // Ignore quota or privacy mode restrictions
  }
}

function safeRemove(storage: Storage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage restrictions
  }
}

export const tokenStore = {
  getAccessToken(): string | null {
    return memory.accessToken;
  },

  getAccessExpiresAtMs(): number {
    return memory.accessExpiresAtMs;
  },

  isPasswordChangeRequired(): boolean {
    return memory.passwordChangeRequired;
  },

  getRefreshToken(): string | null {
    if (typeof window === 'undefined') return null;
    return (
      safeGet(window.sessionStorage, REFRESH_TOKEN_KEY) ??
      safeGet(window.localStorage, REFRESH_TOKEN_KEY)
    );
  },

  isRemembered(): boolean {
    if (typeof window === 'undefined') return false;
    return safeGet(window.localStorage, REMEMBER_FLAG_KEY) === '1';
  },

  setSession(params: {
    accessToken: string;
    accessExpiresAt: string;
    refreshToken: string;
    passwordChangeRequired: boolean;
    rememberDevice: boolean;
  }): void {
    memory.accessToken = params.accessToken;
    memory.accessExpiresAtMs = Date.parse(params.accessExpiresAt) || 0;
    memory.passwordChangeRequired = params.passwordChangeRequired;

    if (typeof window === 'undefined') return;

    // Clear both storages first so rotated tokens never linger in the wrong scope
    safeRemove(window.sessionStorage, REFRESH_TOKEN_KEY);
    safeRemove(window.localStorage, REFRESH_TOKEN_KEY);

    if (params.rememberDevice) {
      safeSet(window.localStorage, REFRESH_TOKEN_KEY, params.refreshToken);
      safeSet(window.localStorage, REMEMBER_FLAG_KEY, '1');
    } else {
      safeSet(window.sessionStorage, REFRESH_TOKEN_KEY, params.refreshToken);
      safeRemove(window.localStorage, REMEMBER_FLAG_KEY);
    }
  },

  clear(broadcast = false): void {
    memory.accessToken = null;
    memory.accessExpiresAtMs = 0;
    memory.passwordChangeRequired = false;

    if (typeof window !== 'undefined') {
      safeRemove(window.sessionStorage, REFRESH_TOKEN_KEY);
      safeRemove(window.localStorage, REFRESH_TOKEN_KEY);
      safeRemove(window.localStorage, REMEMBER_FLAG_KEY);
    }

    if (broadcast && channel) {
      try {
        channel.postMessage({ type: 'LOGOUT' });
      } catch {
        // Ignore channel errors
      }
    }
  },

  onRemoteLogout(handler: () => void): () => void {
    if (!channel) return () => {};
    const listener = (event: MessageEvent) => {
      if (event.data?.type === 'LOGOUT') {
        memory.accessToken = null;
        memory.accessExpiresAtMs = 0;
        memory.passwordChangeRequired = false;
        handler();
      }
    };
    channel.addEventListener('message', listener);
    return () => {
      channel?.removeEventListener('message', listener);
    };
  },
};
