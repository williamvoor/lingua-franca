import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { main, PACKAGE_ROOT } from '../src/cli.mjs';
import { fakeRoot, run } from './helpers.mjs';

const tmpDir = (p) => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), p)));

test('C16 build prunes files no role produces, and leaves other dirs alone', () => {
  const root = fakeRoot(PACKAGE_ROOT), cwd = tmpDir('lf-cwd-');
  fs.mkdirSync(path.join(cwd, 'dist', 'claude'), { recursive: true });
  fs.mkdirSync(path.join(cwd, 'dist', 'other'));
  fs.writeFileSync(path.join(cwd, 'dist', 'claude', 'gone.md'), 'x');
  fs.writeFileSync(path.join(cwd, 'dist', 'other', 'keep.txt'), 'x');
  assert.equal(run(main, ['build'], { root, cwd }).code, 0);
  assert.ok(!fs.existsSync(path.join(cwd, 'dist', 'claude', 'gone.md')));
  assert.ok(fs.existsSync(path.join(cwd, 'dist', 'claude', 'scout.md')));
  assert.ok(fs.existsSync(path.join(cwd, 'dist', 'other', 'keep.txt')));
});

test('C18 build rejects options, writing nothing', () => {
  const root = fakeRoot(PACKAGE_ROOT), cwd = tmpDir('lf-cwd-');
  assert.equal(run(main, ['build', '--watch'], { root, cwd }).code, 1);
  assert.equal(run(main, ['build', '--link'], { root, cwd }).code, 1);
  assert.ok(!fs.existsSync(path.join(cwd, 'dist')));
});
