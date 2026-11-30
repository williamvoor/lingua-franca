import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { PACKAGE_ROOT } from '../src/cli.mjs';

const BIN = path.join(PACKAGE_ROOT, 'bin', 'lingua-franca.mjs');

test('C15 build writes dist/{claude,codex,pi} in the cwd', () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'lf-cwd-'));
  const r = spawnSync(process.execPath, [BIN, 'build'], { cwd, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(fs.readdirSync(path.join(cwd, 'dist')).sort(), ['.lingua-franca-manifest.json', 'claude', 'codex', 'pi']);
  assert.ok(fs.existsSync(path.join(cwd, 'dist', 'codex', 'refuter.toml')));
  assert.ok(!fs.existsSync(path.join(cwd, 'dist', 'copilot')));
  const all = ['claude', 'codex', 'pi'].flatMap((h) => fs.readdirSync(path.join(cwd, 'dist', h)));
  assert.ok(!all.some((f) => f.endsWith('.agent.md')), 'no Copilot renders');
  assert.ok(fs.existsSync(path.join(cwd, 'dist', 'pi', 'refuter.md')));
});

test('C15 unknown command exits non-zero', () => {
  const r = spawnSync(process.execPath, [BIN, 'frobnicate'], { encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /unknown command/);
});
