/** A stand-in for Cloudflare Turnstile: the check of a token, where "good-…" counts once and "outage-…" gets no answer, and the script for the page. Whether the real widget lets a person through can only be seen live. */
import { createServer } from 'node:http';

export async function cloudflare() {
  const used = new Map();
  const server = createServer(async (q, r) => {
    let body = '';
    for await (const p of q) body += p;
    const f = new URLSearchParams(body), token = f.get('response'), by = f.get('idempotency_key');
    if (token.startsWith('outage-')) { r.writeHead(502); return r.end(); }
    const success = f.get('secret') === 'check' && token.startsWith('good-') && (used.get(token) ?? by) === by;
    if (success) used.set(token, by);
    r.writeHead(200, { 'Content-Type': 'application/json' }); r.end(JSON.stringify({ success, 'error-codes': success ? [] : ['invalid-input-response'] }));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => { server.closeAllConnections(); server.close(); } };
}

/** Runs in the page instead of Cloudflare's script. `window.bots` says what comes next: a token, or a box to tap first. */
export const SCRIPT = `(() => {
  const all = {}; let n = 0;
  const solve = (w) => { const b = window.bots ?? {}, give = () => w.o.callback((b.tokens?.shift() ?? 'good-' + crypto.randomUUID()));
    if (!b.tap) return setTimeout(give, 50);
    w.o['before-interactive-callback'](); w.at.innerHTML = '<button type="button">I am human</button>'; w.at.firstChild.onclick = () => { w.at.innerHTML = ''; w.o['after-interactive-callback'](); give(); }; };
  window.turnstile = { render: (at, o) => { const id = 'w' + ++n; window.shown = [...(window.shown ?? []), o]; solve(all[id] = { at, o }); return id; }, reset: (id) => solve(all[id]), remove: (id) => { delete all[id]; } };
})()`;
