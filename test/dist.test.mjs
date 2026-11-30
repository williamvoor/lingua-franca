import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { main, PACKAGE_ROOT } from '../src/cli.mjs';
import { fakeRoot, run } from './helpers.mjs';

const tmpDir = (p) => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), p)));

test('C16 C43 build prunes files a previous build wrote and no role produces now', () => {
  const root = fakeRoot(PACKAGE_ROOT), cwd = tmpDir('lf-cwd-');
  assert.equal(run(main, ['build'], { root, cwd }).code, 0);
  const manifestPath = path.join(cwd, 'dist', '.lingua-franca-manifest.json');
  const first = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.ok(first.includes('claude/scout.md'));
  // Simulate a role that existed at the last build and has since been removed.
  fs.writeFileSync(path.join(cwd, 'dist', 'claude', 'gone.md'), 'x');
  fs.writeFileSync(manifestPath, JSON.stringify([...first, 'claude/gone.md'].sort()));
  assert.equal(run(main, ['build'], { root, cwd }).code, 0);
  assert.ok(!fs.existsSync(path.join(cwd, 'dist', 'claude', 'gone.md')));
  assert.ok(fs.existsSync(path.join(cwd, 'dist', 'claude', 'scout.md')));
  assert.deepEqual(JSON.parse(fs.readFileSync(manifestPath, 'utf8')), first);
  assert.deepEqual([...first].sort(), first, 'manifest is sorted');
  const onDisk = ['claude', 'codex', 'copilot', 'pi'].flatMap((h) => fs.readdirSync(path.join(cwd, 'dist', h)).map((f) => `${h}/${f}`)).sort();
  assert.deepEqual(first, onDisk, 'manifest lists exactly the rendered files');
});

test('C44 build ignores malformed manifest entries and deletes nothing for them', () => {
  const root = fakeRoot(PACKAGE_ROOT), cwd = tmpDir('lf-cwd-');
  assert.equal(run(main, ['build'], { root, cwd }).code, 0);
  const dist = path.join(cwd, 'dist');
  fs.mkdirSync(path.join(dist, 'claude', 'sub'));
  fs.mkdirSync(path.join(dist, 'other'));
  fs.writeFileSync(path.join(dist, 'other', 'keep.txt'), 'x');
  fs.writeFileSync(path.join(cwd, 'outside.txt'), 'x');
  fs.writeFileSync(path.join(dist, '.lingua-franca-manifest.json'),
    JSON.stringify(['claude', 'claude/sub', '../outside.txt', 'other/keep.txt', '/etc/hosts', 'claude/../../outside.txt', 42]));
  const r = run(main, ['build'], { root, cwd });
  assert.equal(r.code, 0, r.err);
  assert.ok(fs.existsSync(path.join(dist, 'claude', 'sub')));
  assert.ok(fs.existsSync(path.join(dist, 'other', 'keep.txt')));
  assert.ok(fs.existsSync(path.join(cwd, 'outside.txt')));
});

test('C42 build leaves files it did not write', () => {
  const root = fakeRoot(PACKAGE_ROOT), cwd = tmpDir('lf-cwd-');
  fs.mkdirSync(path.join(cwd, 'dist', 'claude'), { recursive: true });
  fs.mkdirSync(path.join(cwd, 'dist', 'other'));
  fs.writeFileSync(path.join(cwd, 'dist', 'claude', 'mine.md'), 'x');
  fs.writeFileSync(path.join(cwd, 'dist', 'other', 'keep.txt'), 'x');
  assert.equal(run(main, ['build'], { root, cwd }).code, 0);
  assert.equal(run(main, ['build'], { root, cwd }).code, 0);
  assert.ok(fs.existsSync(path.join(cwd, 'dist', 'claude', 'mine.md')));
  assert.ok(fs.existsSync(path.join(cwd, 'dist', 'other', 'keep.txt')));
  assert.ok(fs.existsSync(path.join(cwd, 'dist', 'claude', 'scout.md')));
});

test('C18 build rejects options, writing nothing', () => {
  const root = fakeRoot(PACKAGE_ROOT), cwd = tmpDir('lf-cwd-');
  assert.equal(run(main, ['build', '--watch'], { root, cwd }).code, 1);
  assert.equal(run(main, ['build', '--link'], { root, cwd }).code, 1);
  assert.ok(!fs.existsSync(path.join(cwd, 'dist')));
});
