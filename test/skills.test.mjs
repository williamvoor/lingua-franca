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

test('C30 crew is model-invocable', () => {
  const { data } = parseFrontmatter(fs.readFileSync(path.join(SKILLS, 'crew', 'SKILL.md'), 'utf8'));
  assert.notEqual(data['disable-model-invocation'], true);
  const oa = YAML.parse(fs.readFileSync(path.join(SKILLS, 'crew', 'agents', 'openai.yaml'), 'utf8'));
  assert.equal(oa.policy.allow_implicit_invocation, true);
});
