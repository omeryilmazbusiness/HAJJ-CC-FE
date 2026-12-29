/** Calls to the backend. Paths, bodies and answers are typed from its contract (schema.d.ts), so a wrong field does not compile. */
import { authenticatedRequest } from '../auth/apiClient';
import type { paths } from './schema';

type Json<T> = T extends { content: { 'application/json': infer B } } ? B : never;
type With<M extends 'get' | 'post'> = { [P in keyof paths]: paths[P] extends Record<M, { responses: unknown }> ? P : never }[keyof paths];
type Op<P extends keyof paths, M extends 'get' | 'post'> = paths[P] extends Record<M, infer O> ? O : never;
type Sent<P extends keyof paths> = Op<P, 'post'> extends { requestBody: infer B } ? Json<B> : never;
type Answer<O, S extends number> = O extends { responses: Record<S, infer R> } ? Json<R> : never;

/** Stores a new record and returns it as the backend keeps it. */
export const create = <P extends With<'post'>>(path: P, body: Sent<P>) => authenticatedRequest<Answer<Op<P, 'post'>, 201>>(path, { method: 'POST', body });
export const read = <P extends With<'get'>>(path: P) => authenticatedRequest<Answer<Op<P, 'get'>, 200>>(path, { method: 'GET' });
