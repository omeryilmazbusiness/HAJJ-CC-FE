/**
 * Step 3 of the loop: proof that does not rest on the screen or on the answer of the call that is being checked. While the
 * lists of the screens are still samples (reading comes last), this is what shows that a record is really kept.
 */
import assert from 'node:assert/strict';
import { call, signIn } from './people.mjs';

const quote = (s) => `'${String(s).replaceAll("'", "''")}'`;

/** @param x table, path: where the record lives; id; row: its expected columns; seen: the expected answer of the API; by: who made it; also: other actions that belong to the same record; other: somebody of another company; listed: it can only be read in a list */
export async function verifyCreated({ api, sql }, x) {
  const row = JSON.parse(await sql(`SELECT row_to_json(t) FROM ${x.table} t WHERE id = ${quote(x.id)}`) || 'null');
  assert.ok(row, 'the record is in the database');
  for (const [k, v] of Object.entries(x.row)) assert.deepEqual(row[k], v, `column ${k}`);

  const token = await signIn(api, x.by.tenant, x.by.email, x.by.password);
  const read = async (as) => {
    if (!x.listed) return call(api, 'GET', `${x.path}/${x.id}`, as);
    const body = (await call(api, 'GET', `${x.path}?limit=200`, as)).body.items.find((i) => i.id === x.id);
    return { status: body ? 200 : 404, body };
  };
  const got = await read({ token, tenant: x.by.tenant });
  assert.equal(got.status, 200, 'a new session can read the record');
  for (const [k, v] of Object.entries(x.seen)) assert.deepEqual(got.body[k], v, `answer ${k}`);

  const foreign = await read({ token: x.other.token, tenant: x.other.tenant });
  assert.equal(foreign.status, 404, 'another company cannot see it');

  const log = JSON.parse(await sql(`SELECT coalesce(json_agg(json_build_object('action', action, 'actor', actor_id)), '[]') FROM audit_log WHERE entity_id = ${quote(x.id)}`));
  assert.deepEqual(log.map((l) => `${l.action} ${l.actor}`).sort(), [x.action, ...(x.also ?? [])].map((action) => `${action} ${x.by.id}`).sort(), 'the audit log says who made it, once');
}
