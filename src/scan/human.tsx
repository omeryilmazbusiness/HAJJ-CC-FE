/** Keeps programs from sending reports: Cloudflare Turnstile gives a token for each report. People notice nothing; only when Cloudflare doubts does it ask for a tap. Off while the backend names no widget. */
import { useEffect, useRef, useState } from 'react';
import { GpmIcon } from '../shell/icons';
import { useWords } from './words';

interface Turnstile { render: (at: HTMLElement, options: Record<string, unknown>) => string | null | undefined; reset: (id: string) => void; remove: (id: string) => void }
interface Waiting { done: (token: string) => void; fail: () => void }
/** Why there is no token. */
export class NoToken extends Error {}

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
/** A token counts for 300 seconds; one that is nearly over could be too late on a slow network. */
const FRESH = 240_000;
/** How long to wait for a token, and how long when there is something to tap. */
const WAIT = 20_000, WAIT_TAP = 120_000;

let script: Promise<Turnstile> | undefined;
const load = () => script ??= new Promise<Turnstile>((done, fail) => {
  const el = document.createElement('script'), missing = () => { script = undefined; el.remove(); fail(new NoToken()); };
  el.src = SCRIPT; el.async = true; el.onerror = missing;
  el.onload = () => { const { turnstile } = window as { turnstile?: Turnstile }; if (turnstile) done(turnstile); else missing(); };
  document.head.append(el);
});

/** One widget on the page. It gets a token ahead of time, so that one tap on an issue still sends at once. */
function widget(sitekey: string, at: HTMLElement, language: string, onAsk: (ask: boolean) => void) {
  let api: Turnstile | undefined, id: string | null | undefined, ready: { token: string; until: number } | undefined, tap = false, broken = false, closed = false;
  const waiting = new Set<Waiting>();
  const show = () => onAsk(tap && waiting.size > 0);
  const again = () => { broken = false; ready = undefined; if (api && id) api.reset(id); };
  const give = (token: string) => {
    tap = false; broken = false;
    const [first] = waiting;
    // Each token counts once: the next one is fetched right away.
    if (first) { first.done(token); again(); } else ready = { token, until: Date.now() + FRESH };
    show();
  };
  const open = async () => {
    const t = await load();
    if (closed || id) return;
    api = t;
    id = t.render(at, {
      sitekey, language, theme: 'dark', size: 'flexible', appearance: 'interaction-only', callback: give,
      'expired-callback': () => { ready = undefined; },
      // It tries again by itself; whoever waits is told when the time is over.
      'error-callback': () => { broken = true; return true; },
      'unsupported-callback': () => { broken = true; [...waiting].forEach((w) => w.fail()); },
      'before-interactive-callback': () => { tap = true; show(); }, 'after-interactive-callback': () => { tap = false; show(); },
    });
  };
  open().catch(() => undefined);
  return {
    token: () => new Promise<string>((resolve, reject) => {
      if (ready && ready.until > Date.now()) { const { token } = ready; again(); resolve(token); return; }
      const start = Date.now(), end = () => { window.clearInterval(clock); waiting.delete(me); show(); };
      const me: Waiting = { done: (token) => { end(); resolve(token); }, fail: () => { end(); reject(new NoToken()); } };
      const clock = window.setInterval(() => { if (Date.now() - start > (tap ? WAIT_TAP : WAIT)) me.fail(); }, 500);
      waiting.add(me);
      if (ready || broken) again();
      show();
      open().catch(me.fail);
    }),
    close: () => { closed = true; [...waiting].forEach((w) => w.fail()); if (api && id) api.remove(id); },
  };
}

let current: ReturnType<typeof widget> | undefined;
/** Proof for the backend that a person is there; empty when it asks for none. */
export const humanToken = async () => (current ? current.token() : '');

/** Holds the widget. It comes up only when someone waits for it and has to tap. */
export function HumanCheck({ siteKey }: { siteKey: string }) {
  const { T, ar } = useWords(), at = useRef<HTMLDivElement>(null), [ask, setAsk] = useState(false), language = useRef(ar ? 'ar' : 'en');
  useEffect(() => {
    const mine = current = widget(siteKey, at.current!, language.current, setAsk);
    return () => { mine.close(); if (current === mine) current = undefined; };
  }, [siteKey]);
  return (
    <div className="sq-human" data-ask={ask || undefined} inert={!ask} role="group" aria-label={T('One tap to go on', 'لمسة واحدة للمتابعة')}>
      <p><GpmIcon name="check" size={30} />{T('One tap to go on', 'لمسة واحدة للمتابعة')}</p>
      <div ref={at} />
    </div>
  );
}
