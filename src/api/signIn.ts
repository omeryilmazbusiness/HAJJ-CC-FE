/** How the company signs in with its own accounts. */
import type { components, paths } from './schema';
import { authenticatedRequest } from '../auth/apiClient';

export type CompanySignIn = components['schemas']['CompanySignIn'];
export type SignInInput = paths['/api/v1/company/sso']['put']['requestBody']['content']['application/json'];

export const getSignIn = () => authenticatedRequest<CompanySignIn>('/api/v1/company/sso', { method: 'GET' });
export const putSignIn = (body: SignInInput) => authenticatedRequest<CompanySignIn>('/api/v1/company/sso', { method: 'PUT', body });
