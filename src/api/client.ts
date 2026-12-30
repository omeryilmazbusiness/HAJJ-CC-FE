/** Calls to the backend. Paths, bodies and answers are typed from its contract (schema.d.ts), so a wrong field does not compile. */
import { authenticatedRequest } from '../auth/apiClient';
import type { paths } from './schema';

type Json<T> = T extends { content: { 'application/json': infer B } } ? B : never;
type With<M extends 'get' | 'post' | 'put' | 'patch' | 'delete'> = { [P in keyof paths]: paths[P] extends Record<M, { responses: unknown }> ? P : never }[keyof paths];
type Op<P extends keyof paths, M extends 'get' | 'post' | 'put' | 'patch' | 'delete'> = paths[P] extends Record<M, infer O> ? O : never;
type Sent<P extends keyof paths, M extends 'post' | 'put' | 'patch' = 'post'> = Op<P, M> extends { requestBody: infer B } ? Json<B> : never;
type Answer<O, S extends number> = O extends { responses: Record<S, infer R> } ? Json<R> : never;

const fill = (path: string, at: Record<string, string>) => path.replace(/{(\w+)}/g, (_, k: string) => encodeURIComponent(at[k]));
/** Stores a new record and returns it as the backend keeps it. `at` fills the {names} in the path. */
export const create = <P extends With<'post'>>(path: P, body: Sent<P>, at: Record<string, string> = {}) => authenticatedRequest<Answer<Op<P, 'post'>, 201>>(fill(path, at), { method: 'POST', body });
/** Replaces what can be changed of a record, all of it at once. */
export const update = <P extends With<'put'>>(path: P, body: Sent<P, 'put'>, at: Record<string, string>) => authenticatedRequest<Answer<Op<P, 'put'>, 200>>(fill(path, at), { method: 'PUT', body });
/** The same for the records that the backend changes with PATCH. */
export const change = <P extends With<'patch'>>(path: P, body: Sent<P, 'patch'>, at: Record<string, string>) => authenticatedRequest<Answer<Op<P, 'patch'>, 200>>(fill(path, at), { method: 'PATCH', body });
/** Takes a record away. */
export const remove = <P extends With<'delete'>>(path: P, at: Record<string, string>) => authenticatedRequest<void>(fill(path, at), { method: 'DELETE' });
/** A list becomes one value after the other: code=A&code=B. */
const asked = (query?: unknown) => (query ? `?${new URLSearchParams(Object.entries(query as object).flatMap(([k, v]) => (Array.isArray(v) ? v : [v]).map((x) => [k, String(x)])))}` : '');
type Asked<P extends keyof paths> = Op<P, 'get'> extends { parameters: { query?: infer Q } } ? Q : never;
/** Has something done to a record. */
export const act = <P extends With<'post'>>(path: P, at: Record<string, string>, body?: Sent<P>) => authenticatedRequest<Answer<Op<P, 'post'>, 200>>(fill(path, at), { method: 'POST', ...(body ? { body } : {}) });
export const read = <P extends With<'get'>>(path: P, query?: Asked<P>, at: Record<string, string> = {}) => authenticatedRequest<Answer<Op<P, 'get'>, 200>>(fill(path, at) + asked(query), { method: 'GET' });
/** Every record of a list that comes in pages. */
export async function readAll<P extends With<'get'>>(path: P, query: Omit<NonNullable<Asked<P>>, 'after' | 'limit'> | Record<string, never> = {}): Promise<Listed<P>[]> {
  const out: Listed<P>[] = [];
  for (let after: string | null | undefined = ''; after !== null && after !== undefined;) {
    const page = await read(path, { ...query, limit: 200, ...(after && { after }) } as unknown as Asked<P>) as { items: Listed<P>[]; next_cursor?: string | null };
    out.push(...page.items); after = page.next_cursor;
  }
  return out;
}
type Listed<P extends keyof paths> = Answer<Op<P, 'get'>, 200> extends { items: (infer I)[] } ? I : never;
