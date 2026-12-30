/** Stand-ins for Google's mail service and for the identity provider of a company. The real ones can only be tried live. */
import { createHash, createSign, generateKeyPairSync, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';

const b64 = (x) => Buffer.from(x).toString('base64url');
export const CLIENT = { id: 'check-client', secret: 'check-secret' };

/**
 * `/mail/…` takes mails and `/letters?to=` gives them back. Everything else is the provider, whose page asks for nothing but an address:
 * it is as if this person had already proved who they are.
 */
export async function office() {
  const letters = [], codes = new Map(), { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  let url;
  const server = createServer(async (q, r) => {
    let body = '';
    for await (const p of q) body += p;
    const at = new URL(q.url, url), json = (x, status = 200) => { r.writeHead(status, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(x)); };
    if (at.pathname === '/mail/token') return json({ access_token: 'check', expires_in: 3599 });
    if (at.pathname === '/mail/send') {
      const raw = Buffer.from(JSON.parse(body).raw, 'base64').toString(), text = raw.split(/\r?\n\r?\n/).map((x) => (/^[\w+/=\s]+$/.test(x.split(/\r?\n--/)[0]) ? Buffer.from(x.split(/\r?\n--/)[0], 'base64').toString() : '')).join('\n');
      letters.push({ to: /^To: <?([^>\r\n]+)/m.exec(raw)?.[1], text });
      return json({ id: '1' });
    }
    if (at.pathname === '/letters') return json(letters.filter((l) => l.to === at.searchParams.get('to')));
    if (at.pathname === '/.well-known/openid-configuration') return json({ issuer: url, authorization_endpoint: `${url}/authorize`, token_endpoint: `${url}/token`, jwks_uri: `${url}/keys`, response_types_supported: ['code'], subject_types_supported: ['public'], id_token_signing_alg_values_supported: ['RS256'] });
    if (at.pathname === '/keys') return json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'check', use: 'sig', alg: 'RS256' }] });
    if (at.pathname === '/authorize') {
      r.writeHead(200, { 'Content-Type': 'text/html' });
      return r.end(`<h1>Company accounts</h1><form action="/go">${[...at.searchParams].map(([k, v]) => `<input type="hidden" name="${k}" value="${v.replaceAll('"', '&quot;')}">`).join('')}<input name="email" aria-label="Email"><button>Continue</button><button name="error" value="access_denied">Cancel</button></form>`);
    }
    if (at.pathname === '/go') {
      const p = Object.fromEntries(at.searchParams), back = new URL(p.redirect_uri), code = randomUUID();
      codes.set(code, p);
      back.search = String(new URLSearchParams({ state: p.state, ...(p.error ? { error: p.error } : { code }) }));
      r.writeHead(302, { Location: String(back) }); return r.end();
    }
    if (at.pathname === '/token') {
      const f = new URLSearchParams(body), basic = Buffer.from((q.headers.authorization ?? '').slice(6), 'base64').toString().split(':').map(decodeURIComponent);
      const [id, secret] = basic.length > 1 ? basic : [f.get('client_id'), f.get('client_secret')];
      if (id !== CLIENT.id || secret !== CLIENT.secret) return json({ error: 'invalid_client' }, 401);
      const p = codes.get(f.get('code')); codes.delete(f.get('code'));
      if (!p || p.code_challenge !== createHash('sha256').update(f.get('code_verifier') ?? '').digest('base64url')) return json({ error: 'invalid_grant' }, 400);
      const now = Math.floor(Date.now() / 1000), head = `${b64(JSON.stringify({ alg: 'RS256', kid: 'check' }))}.${b64(JSON.stringify({ iss: url, aud: CLIENT.id, sub: `sub-${p.email}`, email: p.email, email_verified: true, nonce: p.nonce, iat: now, exp: now + 300 }))}`;
      return json({ access_token: 'check', token_type: 'Bearer', expires_in: 300, id_token: `${head}.${createSign('RSA-SHA256').update(head).sign(privateKey, 'base64url')}` });
    }
    json({}, 404);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  url = `http://127.0.0.1:${server.address().port}`;
  return { url, close: () => { server.closeAllConnections(); server.close(); } };
}
