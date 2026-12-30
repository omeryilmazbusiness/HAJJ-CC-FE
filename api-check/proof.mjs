/** The proof of work of the page behind a QR sticker, for checks that call the backend without the page. */
import { createHash } from 'node:crypto';

/** What the backend asks for: eight nonces, each hash with as many zero bits as the last byte of the body says. */
export function solve(challenge) {
  const body = challenge.split('.')[0], zeros = Buffer.from(body, 'base64url').at(-1);
  let out = `${challenge}.`;
  for (let part = 0; part < 8; part++) for (let n = 0; ; n++) {
    const nonce = n.toString(16).padStart(8, '0');
    if (createHash('sha256').update(`${body}.${part}${nonce}`).digest().readUInt32BE(0) >>> (32 - zeros) === 0) { out += nonce; break; }
  }
  return out;
}
export async function proof(api, sticker) {
  const r = await fetch(`${api}/q/${sticker}/challenge`), body = await r.json();
  if (!r.ok) throw new Error(`challenge ${r.status} ${body.code}`);
  return solve(body.challenge);
}
/** A session for one report. */
export async function openSession(api, sticker) {
  const r = await fetch(`${api}/q/${sticker}/session`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ proof: await proof(api, sticker) }) }), body = await r.json();
  if (!r.ok) throw new Error(`session ${r.status} ${body.code}`);
  return body.session_token;
}
