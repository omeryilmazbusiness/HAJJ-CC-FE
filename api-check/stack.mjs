/**
 * The whole product on this machine, on an EMPTY database that is thrown away afterwards: PostgreSQL, the backend from its
 * source and the built web app, on their own ports. Nothing here can reach the live system. Needs Go, the PostgreSQL programs
 * and the backend beside this repository (or its path in HAJJ_BE).
 */
import { execFile, execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, openSync, readFileSync, readdirSync, rmSync, chownSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { bucket } from './bucket.mjs';
import { cloudflare } from './cloudflare.mjs';
import { office } from './office.mjs';

const run = promisify(execFile), FE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const BE = resolve(process.env.HAJJ_BE ?? join(FE, '../hajj-cc-be'));

const freePort = () => new Promise((done, fail) => { const s = createServer(); s.once('error', fail); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });
function pgBin() {
  if (process.env.PG_BIN) return process.env.PG_BIN;
  const root = '/usr/lib/postgresql', found = existsSync(root) ? readdirSync(root).filter((v) => existsSync(`${root}/${v}/bin/initdb`)).sort((a, b) => b - a)[0] : undefined;
  if (!found) throw new Error('PostgreSQL was not found. Set PG_BIN to the folder that holds initdb.');
  return `${root}/${found}/bin`;
}
async function answers(url, name, log) {
  for (const end = Date.now() + 30_000; Date.now() < end;) {
    if (await fetch(url).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`${name} did not start:\n${readFileSync(log, 'utf8').slice(-2000)}`);
}

export async function start() {
  if (!existsSync(join(BE, 'cmd/api'))) throw new Error(`The backend was not found in ${BE}. Set HAJJ_BE.`);
  const dir = mkdtempSync(join(tmpdir(), 'hajj-check-')), bin = pgBin(), started = [];
  // PostgreSQL refuses to run as root.
  const root = process.getuid?.() === 0, pg = (cmd, args) => (root ? run('runuser', ['-u', 'postgres', '--', join(bin, cmd), ...args], { cwd: '/' }) : run(join(bin, cmd), args));
  if (root) chownSync(dir, Number(execFileSync('id', ['-u', 'postgres'])), -1);
  const data = join(dir, 'data');
  const store = await bucket(), bots = await cloudflare(), desk = await office();
  const stop = async () => {
    store.close(); bots.close(); desk.close();
    for (const p of started) p.kill();
    await pg('pg_ctl', ['-D', data, '-m', 'immediate', 'stop']).catch(() => undefined);
    rmSync(dir, { recursive: true, force: true });
  };
  const serve = (name, cmd, args, opts) => { const log = join(dir, `${name}.log`), fd = openSync(log, 'w'); started.push(spawn(cmd, args, { stdio: ['ignore', fd, fd], ...opts })); return log; };
  try {
    const [dbPort, apiPort, guardedPort, webPort] = [await freePort(), await freePort(), await freePort(), await freePort()];
    const api = `http://127.0.0.1:${apiPort}`, guarded = `http://127.0.0.1:${guardedPort}`, web = `http://127.0.0.1:${webPort}`;
    const owner = `postgres://hajjcc_owner@127.0.0.1:${dbPort}/hajjcc?sslmode=disable`, admin = `postgres://root_check@127.0.0.1:${dbPort}/hajjcc?sslmode=disable`, platformKey = randomBytes(32).toString('hex');
    const sql = async (text, db = admin) => (await run('psql', [db, '-XqAt', '-v', 'ON_ERROR_STOP=1', '-c', text])).stdout.trim();
    const database = async () => {
      await pg('initdb', ['-D', data, '-U', 'root_check', '--auth=trust', '-E', 'UTF8', '--locale=C.UTF-8', '--no-sync']);
      await pg('pg_ctl', ['-D', data, '-w', '-l', join(dir, 'data', 'log'), '-o', `-p ${dbPort} -c listen_addresses=127.0.0.1 -c unix_socket_directories= -c fsync=off`, 'start']);
      const first = admin.replace('/hajjcc?', '/postgres?');
      // As on the live database, the owner sees the rows of every company: only then does a scan, which belongs to no company yet, find its code.
      await run('psql', [first, '-Xq', '-v', 'ON_ERROR_STOP=1', '-c', 'CREATE ROLE hajjcc_owner LOGIN BYPASSRLS', '-c', 'CREATE DATABASE hajjcc OWNER hajjcc_owner', '-f', join(BE, 'scripts/dev-roles.sql')]);
    };
    await Promise.all([
      database(),
      run('go', ['build', '-o', dir, './cmd/api', './cmd/migrate', './cmd/worker'], { cwd: BE }),
      run(process.execPath, [join(FE, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', join(dir, 'web'), '--logLevel', 'error'], { cwd: FE, env: { ...process.env, VITE_API_BASE_URL: api, VITE_TENANT_SLUG: 'emaar' } }),
    ]);
    await run(join(dir, 'migrate'), [], { env: { PATH: process.env.PATH, MIGRATE_DATABASE_URL: owner } });
    const files = { AWS_ENDPOINT_URL: store.url, AWS_S3_BUCKET_NAME: 'check', AWS_ACCESS_KEY_ID: 'check', AWS_SECRET_ACCESS_KEY: 'check', AWS_S3_URL_STYLE: 'path' };
    const DATABASE_URL = `postgres://hajjcc_api:hajjcc_api@127.0.0.1:${dbPort}/hajjcc?sslmode=disable`;
    // cwd is the temporary folder: a .env of the backend must not decide anything here.
    const signIn = { PASSWORD_RESET_DELIVERY: 'email', GMAIL_URL: `${desk.url}/mail`, GMAIL_CLIENT_ID: 'check', GMAIL_CLIENT_SECRET: 'check', GMAIL_REFRESH_TOKEN: 'check', SECRETS_KEY: randomBytes(32).toString('hex'), SSO_ALLOW_INSECURE: 'true' };
    const backend = (name, port, more = {}) => serve(name, join(dir, 'api'), [], { cwd: dir, env: { ...more,
      PATH: process.env.PATH, APP_ENV: 'development', HTTP_ADDR: `127.0.0.1:${port}`, DATABASE_URL, ...files, ...signIn,
      PLATFORM_API_KEY: platformKey, QR_PUBLIC_BASE_URL: web, AUTH_SIGNING_KEY: randomBytes(32).toString('hex'), CORS_ALLOWED_ORIGINS: web, RATE_LIMIT_AUTH_PER_MINUTE: '0', RATE_LIMIT_API_PER_MINUTE: '0', RATE_LIMIT_PUBLIC_REPORT_PER_MINUTE: '0', RATE_LIMIT_PUBLIC_IPQR_PER_MINUTE: '1000', RATE_LIMIT_PUBLIC_QR_GLOBAL_PER_MINUTE: '1000',
    } });
    // The second one asks for the bot check, as the live one does; both use the same database.
    const apiLog = backend('api', apiPort), guardedLog = backend('guarded', guardedPort, { TURNSTILE_SITE_KEY: 'check', TURNSTILE_SECRET: 'check', TURNSTILE_VERIFY_URL: bots.url });
    serve('worker', join(dir, 'worker'), [], { cwd: dir, env: { PATH: process.env.PATH, APP_ENV: 'development', DATABASE_URL, WORKER_INTERVAL: '1s', ...files } });
    const webLog = serve('web', process.execPath, [join(FE, 'node_modules/vite/bin/vite.js'), 'preview', '--outDir', join(dir, 'web'), '--host', '127.0.0.1', '--port', String(webPort), '--strictPort'], { cwd: FE });
    await Promise.all([answers(`${api}/readyz`, 'The backend', apiLog), answers(`${guarded}/readyz`, 'The backend with the bot check', guardedLog), answers(web, 'The web app', webLog)]);
    return { api, guarded, desk: desk.url, web, db: admin, platformKey, sql, stop };
  } catch (e) { await stop(); throw e; }
}
