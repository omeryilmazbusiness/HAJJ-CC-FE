// Runs the QMS 5-minute timer once (escalation, overdue alerts). Demo / test environments only.
// Usage: node qa/tests/tick.mjs
import fs from 'node:fs';
const here = new URL('..', import.meta.url).pathname;
const cfg = JSON.parse(fs.readFileSync(fs.existsSync(here + 'config.json') ? here + 'config.json' : here + 'config.example.json', 'utf8'));
const api = cfg.baseUrl.replace(/\/$/, '') + cfg.apiPath;
const h = { 'Content-Type': 'application/json', Origin: cfg.baseUrl };
const login = await fetch(api + '/staff/login', { method: 'POST', headers: h, body: JSON.stringify({ person: cfg.personas.gpm.id }) });
if (!login.ok) { console.error('sign-in failed', login.status); process.exit(1); }
const { token } = await login.json();
const r = await fetch(api + '/tick', { method: 'POST', headers: { ...h, Authorization: 'Bearer ' + token } });
console.log('tick', r.status, await r.text());
await fetch(api + '/staff/logout', { method: 'POST', headers: { ...h, Authorization: 'Bearer ' + token } });
process.exit(r.ok ? 0 : 1);
