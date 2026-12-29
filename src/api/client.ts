/** Calls to the backend. Paths, bodies and answers are typed from its contract (schema.d.ts), so a wrong field does not compile. */
import { authenticatedRequest } from '../auth/apiClient';
import type { paths } from './schema';

type Json<T> = T extends { content: { 'application/json': infer B } } ? B : never;
type With<M extends 'get' | 'post'> = { [P in keyof paths]: paths[P] extends Record<M, { responses: unknown }> ? P : never }[keyof paths];
type Op<P extends keyof paths, M extends 'get' | 'post'> = paths[P] extends Record<M, infer O> ? O : never;
type Sent<P extends keyof paths> = Op<P, 'post'> extends { requestBody: infer B } ? Json<B> : never;
type Answer<O, S extends number> = O extends { responses: Record<S, infer R> } ? Json<R> : never;

/** Stores a new record and returns it as the backend keeps it. `at` fills the {names} in the path. */
export const create = <P extends With<'post'>>(path: P, body: Sent<P>, at: Record<string, string> = {}) => authenticatedRequest<Answer<Op<P, 'post'>, 201>>(path.replace(/{(\w+)}/g, (_, k: string) => encodeURIComponent(at[k])), { method: 'POST', body });
type Asked<P extends keyof paths> = Op<P, 'get'> extends { parameters: { query?: infer Q } } ? Q : never;
export const read = <P extends With<'get'>>(path: P, query?: Asked<P>) => authenticatedRequest<Answer<Op<P, 'get'>, 200>>(query ? `${path}?${new URLSearchParams(query as Record<string, string>)}` : path, { method: 'GET' });
