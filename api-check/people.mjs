/** The companies and accounts of a check, made through the API like real ones. */
import { randomBytes } from 'node:crypto';

/** One call. The answer is returned whatever its status is: a refusal is a result too. */
export async function call(api, method, path, { token, tenant, body } = {}) {
  const r = await fetch(api + path, { method, headers: { ...(tenant && { 'X-Tenant': tenant }), ...(token && { Authorization: `Bearer ${token}` }), ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) });
  const text = await r.text();
  return { status: r.status, body: text ? JSON.parse(text) : null };
}
async function must(...args) {
  const r = await call(...args);
  if (r.status >= 300) throw new Error(`${args[1]} ${args[2]}: ${r.status} ${JSON.stringify(r.body)}`);
  return r.body;
}

export async function signIn(api, tenant, identifier, password) {
  return (await must(api, 'POST', '/api/v1/auth/login', { tenant, body: { identifier, password } })).access_token;
}
/** Replaces the first password, as every new person has to. */
async function settleIn(api, tenant, id, email, first) {
  const password = randomBytes(12).toString('base64url');
  await must(api, 'POST', '/api/v1/auth/password/change', { tenant, token: await signIn(api, tenant, email, first), body: { current_password: first, new_password: password } });
  return { id, email, password, tenant, token: await signIn(api, tenant, email, password) };
}

/** A company with the two sectors, a season, its GPM and a Sector GM, who may not change places. */
export async function company({ api, platformKey }, slug) {
  const made = await must(api, 'POST', '/platform/v1/tenants', { token: platformKey, body: { slug, name: slug.toUpperCase(), default_locale: 'en', timezone: 'Asia/Riyadh', admin: { full_name: 'Check Admin', email: `admin@${slug}.example.com` } } });
  const admin = await settleIn(api, slug, made.admin.id, `admin@${slug}.example.com`, made.admin.temporary_password), as = { token: admin.token, tenant: slug };
  const roles = (await must(api, 'GET', '/api/v1/roles', as)).items, role = (name) => roles.find((r) => r.name === name).id;
  const arafat = await must(api, 'POST', '/api/v1/sectors', { ...as, body: { code: 'ARF', name: 'Arafat' } });
  await must(api, 'POST', '/api/v1/sectors', { ...as, body: { code: 'MNA', name: 'Mina' } });
  await must(api, 'POST', '/api/v1/seasons', { ...as, body: { year: 2027, name: 'Hajj 2027', starts_on: '2027-05-01', ends_on: '2027-06-15', phase: 'pre' } });
  const person = async (name, email, role_id, scope_id = null) => {
    const u = await must(api, 'POST', '/api/v1/users', { ...as, body: { full_name: name, email, assignments: [{ role_id, scope_id }] } });
    return settleIn(api, slug, u.id ?? u.user.id, email, u.temporary_password);
  };
  return { slug, arafat: arafat.id, role, person, admin, gpm: await person('Check GPM', `gpm@${slug}.example.com`, role('GPM')), junior: await person('Check Sector GM', `gm@${slug}.example.com`, role('Sector GM'), arafat.id) };
}
