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
