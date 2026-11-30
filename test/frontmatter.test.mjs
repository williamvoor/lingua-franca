import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFrontmatter, parseRole } from '../src/frontmatter.mjs';

test('C1 parses frontmatter with nested maps and lists', () => {
  const { data, body } = parseFrontmatter('---\nname: x\ndescription: d\nclaude:\n  tools: [a, b]\n  nested:\n    k: 1\n---\nBody\n');
  assert.deepEqual(data.claude, { tools: ['a', 'b'], nested: { k: 1 } });
  assert.equal(body, 'Body\n');
});

test('C1 rejects missing name or description', () => {
  assert.throws(() => parseRole('---\ndescription: d\n---\nb'), /"name" is required/);
  assert.throws(() => parseRole('---\nname: n\n---\nb'), /"description" is required/);
  assert.throws(() => parseRole('---\nname: n\ndescription: ""\n---\nb'), /"description" is required/);
});

test('C1 rejects a file with no frontmatter and a non-map harness block', () => {
  assert.throws(() => parseRole('no fence'), /frontmatter/);
  assert.throws(() => parseRole('---\nname: n\ndescription: d\ncodex: [1]\n---\n'), /must be a map/);
});

test('C40 role name is a safe slug', () => {
  const role = (n) => `---\nname: ${JSON.stringify(n)}\ndescription: d\n---\nb`;
  for (const bad of ['../x', 'X', 'a/b', '-a', '../../.ssh/x', 'a b', 'a.md']) {
    assert.throws(() => parseRole(role(bad), 'r.md'), /r\.md: frontmatter field "name" must match \^\[a-z0-9\]\[a-z0-9-\]\*\$/, bad);
  }
  for (const ok of ['scout', 'crew-x', '0a']) assert.equal(parseRole(role(ok)).name, ok);
});

test('C47 leftover copilot block is ignored', () => {
  const r = parseRole('---\nname: x\ndescription: d\ncopilot:\n  tools: [read]\n---\nb');
  assert.equal(r.name, 'x');
  assert.equal(r.description, 'd');
});
