/** Signing in: what the person reads when it fails. Everything else in the product depends on it. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stack } from './given.mjs';
import { openAs } from './screen.mjs';

const { web, main } = stack;
const refused = async (who) => { const { page, close } = await openAs(web, who, 'en', false); try { return await page.getByRole('alert').innerText(); } finally { await close(); } };

test('a wrong password and an account that is not a GPM are told apart', async () => {
  const [wrong, junior] = await Promise.all([refused({ ...main.gpm, password: 'not the password' }), refused(main.junior)]);
  assert.match(wrong, /Invalid credentials/);
  assert.match(junior, /GPM/);
});
