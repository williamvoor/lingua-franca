import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { parseFrontmatter } from '../src/frontmatter.mjs';
import { PACKAGE_ROOT } from '../src/cli.mjs';

const SKILLS = path.join(PACKAGE_ROOT, 'skills');
const names = fs.readdirSync(SKILLS).filter((n) => fs.statSync(path.join(SKILLS, n)).isDirectory());
const DERIVED = ['grilling', 'grill-with-docs', 'domain-modeling', 'agent-delegation'];

test('C11 SKILL.md name matches dir; disable-model-invocation matches openai.yaml', () => {
  assert.deepEqual(names.sort(), ['agent-delegation', 'domain-modeling', 'grill-with-docs', 'grilling']);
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

test('C14 agent-delegation SKILL.md has no SendMessage and no ~/.claude', () => {
  const t = fs.readFileSync(path.join(SKILLS, 'agent-delegation', 'SKILL.md'), 'utf8');
  assert.ok(!t.includes('SendMessage'));
  assert.ok(!t.includes('~/.claude'));
});
