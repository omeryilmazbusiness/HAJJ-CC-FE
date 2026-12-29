/** Where the backend is; empty when it answers on the address of the web app. */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
