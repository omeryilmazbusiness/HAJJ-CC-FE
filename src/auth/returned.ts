/** What the address says when somebody comes from a mail or from the identity provider of the company. */

/** One sign-in that has left for the provider, kept by its state until it comes back. */
interface Leaving { token: string; remember: boolean; at: number }
const KEY = 'hajj360_sso:', LASTS = 10 * 60_000;
const store = <T,>(f: () => T, otherwise: T): T => { try { return f(); } catch { return otherwise; } };

export interface CameBack { state: string; code: string; leaving: Leaving | null; cancelled: boolean }

function read(): { back: CameBack | null; reset: string | null; forgot: boolean } {
  const { pathname, search, hash } = window.location, none = { back: null, reset: null, forgot: false };
  if (!['/sso/callback', '/reset-password', '/forgot-password'].includes(pathname)) return none;
  // Neither a code nor a token stays in the address bar or in the history.
  window.history.replaceState(null, '', '/');
  if (pathname === '/forgot-password') return { ...none, forgot: true };
  if (pathname === '/reset-password') return { ...none, reset: new URLSearchParams(hash.slice(1)).get('token') ?? '' };
  const q = new URLSearchParams(search), state = q.get('state') ?? '';
  const kept = store(() => localStorage.getItem(KEY + state), null), leaving = store(() => (kept ? (JSON.parse(kept) as Leaving) : null), null);
  store(() => localStorage.removeItem(KEY + state), undefined);
  return { ...none, back: { state, code: q.get('code') ?? '', leaving: leaving && Date.now() - leaving.at < LASTS ? leaving : null, cancelled: q.get('error') === 'access_denied' } };
}

/** Read once, when the page opens. */
export const opened = read();

/** Keeps the secret of a sign-in in this browser: somebody else's sign-in cannot be finished here. */
export function remember(state: string, token: string, rememberDevice: boolean): void {
  store(() => {
    for (const k of Object.keys(localStorage)) if (k.startsWith(KEY) && !(Date.now() - (JSON.parse(localStorage.getItem(k) ?? '{}') as Leaving).at < LASTS)) localStorage.removeItem(k);
  }, undefined);
  localStorage.setItem(KEY + state, JSON.stringify({ token, remember: rememberDevice, at: Date.now() } satisfies Leaving));
}
