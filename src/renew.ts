/**
 * Every publish replaces the files of the app. A page that was opened before it asks for parts that are no longer there,
 * so it has to be opened anew; the person stays signed in and goes on where they were.
 */
const TRIED = 'hajj360_renewed', WELCOME = 'hajj360_welcome', PAUSE = 30_000;
const kept = <T,>(f: () => T, otherwise: T): T => { try { return f(); } catch { return otherwise; } };

/** Whether a part of the app could not be loaded, in the words of the browsers and of Vite. */
export const isMissingPart = (e: unknown) => e instanceof Error && /dynamically imported module|importing a module script|valid JavaScript MIME type|preload CSS/i.test(e.message);

let welcoming = false;
/** The film and the quick start are due; a page that is opened anew shows them then. */
export const setWelcoming = (on: boolean) => { welcoming = on; };
/** Read once, when the page opens. */
export const welcomeDue = kept(() => { const due = sessionStorage.getItem(WELCOME) !== null; sessionStorage.removeItem(WELCOME); return due; }, false);

/** What the browser has kept in the place of a missing part must not come back with the new page. */
async function refetch(e: unknown) {
  const named = e instanceof Error ? (/https?:\/\/\S+/.exec(e.message)?.[0] ?? '') : '';
  const parts = new Set([named, ...performance.getEntriesByType('resource').map((r) => r.name)].filter((u) => u.startsWith(`${location.origin}/assets/`) && /\.(js|css)$/.test(u)));
  const all = Promise.allSettled([...parts].map((u) => fetch(u, { cache: 'reload' })));
  await Promise.race([all, new Promise((r) => setTimeout(r, 5000))]);
}

/** Opens the page anew. False when that has just been tried, or cannot be remembered: it must not go round in circles. */
export function renew(e: unknown): boolean {
  const go = kept(() => {
    if (Date.now() - Number(sessionStorage.getItem(TRIED) ?? 0) < PAUSE) return false;
    sessionStorage.setItem(TRIED, String(Date.now()));
    if (welcoming) sessionStorage.setItem(WELCOME, '1');
    return true;
  }, false);
  if (go) void refetch(e).finally(() => window.location.reload());
  return go;
}
