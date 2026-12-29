/** npm run api:types: writes src/api/schema.d.ts from the backend's api/openapi.yaml. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BE } from './stack.mjs';

const kept = join(import.meta.dirname, '../src/api/schema.d.ts');
function made() {
  const dir = mkdtempSync(join(tmpdir(), 'hajj-types-')), out = join(dir, 'schema.d.ts');
  // The generator needs TypeScript 5, this project has 7: it runs apart from the project's packages.
  try { execFileSync('npx', ['-y', '-p', 'openapi-typescript@7.13.0', '-p', 'typescript@5.9.3', 'openapi-typescript', join(BE, 'api/openapi.yaml'), '-o', out], { cwd: dir, stdio: ['ignore', 'ignore', 'inherit'] }); return readFileSync(out, 'utf8'); } finally { rmSync(dir, { recursive: true, force: true }); }
}
export const typesDiffer = () => made() !== readFileSync(kept, 'utf8');
if (process.argv[1] === import.meta.filename) { writeFileSync(kept, made()); console.log('src/api/schema.d.ts is up to date.'); }
