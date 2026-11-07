import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse as parseToml } from 'smol-toml';
import { parseFrontmatter, parseRole } from '../src/frontmatter.mjs';
import { renderClaude, renderCodex, renderCopilot, renderPi, TARGETS } from '../src/render.mjs';

const nasty = 'Finds: things "quoted" # not a comment ' + 'long '.repeat(80);
const body = 'Line one\nback\\slash and """ triple quotes and "" and a tab\t.\n';
const role = {
  name: 'r', description: nasty, body,
  blocks: {
    claude: { tools: 'Read, Bash', model: 'haiku' },
    codex: { model_reasoning_effort: 'high', features: { shell_tool: false } },
    copilot: { tools: ['read', 'execute'] },
    pi: { tools: ['read', 'bash'] },
  },
};

test('C2 Claude render keeps only claude fields, verbatim body, safe YAML', () => {
  const { data, body: b } = parseFrontmatter(renderClaude(role));
  assert.deepEqual(data, { name: 'r', description: nasty, tools: 'Read, Bash', model: 'haiku' });
  assert.equal(b, body);
});

test('C3 Codex render is valid TOML with escaped body and top-level instructions', () => {
  const t = parseToml(renderCodex(role));
  assert.equal(t.name, 'r');
  assert.equal(t.description, nasty);
  assert.equal(t.developer_instructions, body);
  assert.equal(t.model_reasoning_effort, 'high');
  assert.deepEqual({ ...t.features }, { shell_tool: false });
  const text = renderCodex(role);
  assert.ok(text.indexOf('developer_instructions') < text.indexOf('[features]'));
});

test('C3 Codex block may not override reserved keys', () => {
  assert.throws(() => renderCodex({ ...role, blocks: { codex: { name: 'x' } } }), /may not set/);
});

test('C4 Copilot render is <name>.agent.md with copilot fields', () => {
  assert.equal(TARGETS.copilot.file('r'), 'r.agent.md');
  const { data, body: b } = parseFrontmatter(renderCopilot(role));
  assert.deepEqual(data, { name: 'r', description: nasty, tools: ['read', 'execute'] });
  assert.equal(b, body);
});

test('C4b Pi render is <name>.md with pi fields', () => {
  assert.equal(TARGETS.pi.file('r'), 'r.md');
  const { data, body: b } = parseFrontmatter(renderPi(role));
  assert.deepEqual(data, { name: 'r', description: nasty, tools: ['read', 'bash'] });
  assert.equal(b, body);
});

test('C5 omitted fields are not emitted', () => {
  const bare = parseRole('---\nname: b\ndescription: d\n---\nhi\n');
  assert.deepEqual(parseFrontmatter(renderClaude(bare)).data, { name: 'b', description: 'd' });
  assert.deepEqual(parseFrontmatter(renderCopilot(bare)).data, { name: 'b', description: 'd' });
  assert.deepEqual(parseFrontmatter(renderPi(bare)).data, { name: 'b', description: 'd' });
  assert.deepEqual(Object.keys(parseToml(renderCodex(bare))).sort(), ['description', 'developer_instructions', 'name']);
});
