/** What run.mjs has started for the test files. */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

if (!process.env.API_CHECK) throw new Error('Start the checks with "npm run api:check".');
const { db, ...rest } = JSON.parse(process.env.API_CHECK);
export const stack = { ...rest, sql: async (text) => (await promisify(execFile)('psql', [db, '-XqAt', '-v', 'ON_ERROR_STOP=1', '-c', text])).stdout.trim() };
