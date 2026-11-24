import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { parseFrontmatter } from '../src/frontmatter.mjs';
import { PACKAGE_ROOT } from '../src/cli.mjs';

const SKILLS = path.join(PACKAGE_ROOT, 'skills');
const names = fs.readdirSync(SKILLS).filter((n) => fs.statSync(path.join(SKILLS, n)).isDirectory());
const DERIVED = ['grilling', 'grill-with-docs', 'domain-modeling'];

test('C11 SKILL.md name matches dir; disable-model-invocation matches openai.yaml', () => {
  assert.deepEqual(names.sort(), ['crew', 'crew-handoff', 'crew-takeover', 'domain-modeling', 'grill-with-docs', 'grilling']);
  for (const n of names) {
    const { data } = parseFrontmatter(fs.readFileSync(path.join(SKILLS, n, 'SKILL.md'), 'utf8'));
    assert.equal(data.name, n);
    assert.ok(data.description, `${n} description`);
    const oa = YAML.parse(fs.readFileSync(path.join(SKILLS, n, 'agents', 'openai.yaml'), 'utf8'));
    const implicit = oa.policy?.allow_implicit_invocation ?? true;
    assert.equal(implicit, !(data['disable-model-invocation'] === true), n);
  }
});

test('C12 each derived skill folder has a NOTICE with the upstream copyright', () => {
  for (const n of DERIVED) {
    const t = fs.readFileSync(path.join(SKILLS, n, 'NOTICE.md'), 'utf8');
    assert.match(t, /Copyright \(c\) 2026 Matt Pocock/);
    assert.match(t, /Permission is hereby granted/);
  }
});

test('C14 crew SKILL.md has no SendMessage and no ~/.claude', () => {
  const t = fs.readFileSync(path.join(SKILLS, 'crew', 'SKILL.md'), 'utf8');
  assert.ok(!t.includes('SendMessage'));
  assert.ok(!t.includes('~/.claude'));
});

test('C22 handoff and takeover run only when typed', () => {
  for (const n of ['crew-handoff', 'crew-takeover']) {
    const { data } = parseFrontmatter(fs.readFileSync(path.join(SKILLS, n, 'SKILL.md'), 'utf8'));
    assert.equal(data['disable-model-invocation'], true, n);
  }
});

test('C23 handoff writes to self-ignored .handoff/ with the agreed sections', () => {
  const t = fs.readFileSync(path.join(SKILLS, 'crew-handoff', 'SKILL.md'), 'utf8');
  assert.match(t, /\.handoff\/YYYYMMDD-N\.md/);
  assert.match(t, /\.handoff\/\.gitignore/);
  for (const h of ['Repo state', 'Summary', 'Decisions', 'User preferences', 'Verification', 'Gotchas', 'Key files', 'Handover']) {
    assert.match(t, new RegExp(`## ${h}`), h);
  }
  assert.match(t, /Branch:/);
  assert.ok(!t.includes('docs/summary'));
});

test('C24 takeover reads .handoff/, checks drift, prefers current branch, asks with a fallback', () => {
  const t = fs.readFileSync(path.join(SKILLS, 'crew-takeover', 'SKILL.md'), 'utf8');
  assert.match(t, /\.handoff\//);
  assert.match(t, /git log [^`]*<sha>\.\.HEAD/);
  assert.match(t, /Branch:/);
  assert.match(t, /AskUserQuestion/);
  assert.match(t, /markdown/i);
  assert.ok(!t.includes('docs/summary'));
});

test('C25 handoff and takeover are harness-neutral; old names are gone', () => {
  for (const n of ['crew-handoff', 'crew-takeover']) {
    assert.ok(!fs.readFileSync(path.join(SKILLS, n, 'SKILL.md'), 'utf8').includes('~/.claude'), n);
  }
  assert.ok(!/docs\//.test(fs.readFileSync(path.join(SKILLS, 'crew-takeover', 'SKILL.md'), 'utf8')), 'takeover docs/ fallback');
  const files = [
    ...names.flatMap((n) => [path.join(SKILLS, n, 'SKILL.md'), path.join(SKILLS, n, 'agents', 'openai.yaml')]),
    path.join(PACKAGE_ROOT, 'README.md'),
    path.join(PACKAGE_ROOT, 'SPEC.md'),
  ];
  for (const f of files) {
    const t = fs.readFileSync(f, 'utf8');
    assert.ok(!/summarize-chat|read-summary/.test(t), f);
  }
});

test('C26 takeover handles edge cases: no branch match, repo root, few or many items, unknown sha', () => {
  const t = fs.readFileSync(path.join(SKILLS, 'crew-takeover', 'SKILL.md'), 'utf8');
  assert.match(t, /git rev-parse --show-toplevel/);
  assert.match(t, /\^\\d\{8\}-\\d\+\\\.md\$/);
  assert.match(t, /no file matches/i);
  assert.match(t, /no items/i);
  assert.match(t, /more than three/i);
  assert.match(t, /sha is unknown/i);
  const h = fs.readFileSync(path.join(SKILLS, 'crew-handoff', 'SKILL.md'), 'utf8');
  assert.match(h, /git rev-parse --show-toplevel/);
  assert.match(h, /git log -1 --format='%h %s'/);
});

test('C29 takeover always offers doing nothing, and runs crew on the chosen item', () => {
  const t = fs.readFileSync(path.join(SKILLS, 'crew-takeover', 'SKILL.md'), 'utf8');
  assert.match(t, /Nothing for now/);
  assert.match(t, /return to the prompt/i);
  assert.match(t, /`crew` skill/);
  assert.match(t, /\.\.\/crew\/SKILL\.md/);
  assert.ok(!/fewer than two/i.test(t), 'one item still uses the tool');
});
