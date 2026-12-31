/** npm run api:check [word]: starts the product on an empty database and runs the checks, or only those with the word in their path. */
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { company } from './people.mjs';
import { start } from './stack.mjs';
import { typesDiffer } from './types.mjs';

const here = import.meta.dirname, word = process.argv[2] ?? '';
const files = readdirSync(here, { recursive: true }).filter((f) => f.endsWith('.test.mjs') && f.includes(word)).map((f) => join(here, f));
if (!files.length) { console.error(`No check has "${word}" in its path.`); process.exit(1); }
if (typesDiffer()) { console.error('The contract of the backend has changed. Run "npm run api:types" and fix what no longer compiles.'); process.exit(1); }
if (spawnSync('npx', ['tsc'], { stdio: 'inherit' }).status) process.exit(1);

const s = await start();
let code = 1;
const quit = () => { void s.stop().finally(() => process.exit(130)); };
process.once('SIGINT', quit); process.once('SIGTERM', quit);
try {
  // The files run at the same time: those that change records have a company for themselves, `more`.
  const [main, other, more, flood] = [await company(s, 'emaar'), await company(s, 'other'), await company(s, 'more'), await company(s, 'flood')];
  const { api, desk, web, db, platformKey } = s;
  code = await new Promise((done) => spawn(process.execPath, ['--test', ...files], { stdio: 'inherit', env: { ...process.env, API_CHECK: JSON.stringify({ api, desk, web, db, platformKey, main, other, more, flood }) } }).on('exit', (c) => done(c ?? 1)));
} finally { await s.stop(); }
process.exit(code);
