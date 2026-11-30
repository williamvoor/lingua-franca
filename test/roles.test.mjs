import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseToml } from 'smol-toml';
import { parseFrontmatter } from '../src/frontmatter.mjs';
import { TARGETS } from '../src/render.mjs';
import { loadRoles, PACKAGE_ROOT } from '../src/cli.mjs';

// Copied from the pre-migration plugins/crew/agents/*.md (commit 9657caf).
const EXPECTED = {
  scout: { tools: 'Read, Bash', model: 'haiku' },
  researcher: { tools: 'Read, Glob, Grep, Bash, WebFetch, WebSearch', model: 'sonnet' },
  refuter: { tools: 'Read, Glob, Grep, Bash', model: 'sonnet', effort: 'high' },
  debugger: { tools: 'Read, Write, Edit, Glob, Grep, Bash, NotebookEdit', model: 'opus', effort: 'high' },
  // Restored from the trashed builder.md (22 Oct), with the model changed to an alias.
  builder: { tools: 'Read, Write, Edit, Glob, Grep, Bash, NotebookEdit', model: 'opus', effort: 'low' },
};

// Pi tool names. researcher's web tools come from pi-web-access, which pi-subagents loads
// only into background children, hence async.
const PI_TOOLS = {
  scout: ['read', 'bash', 'grep', 'find', 'ls'],
  researcher: ['read', 'bash', 'grep', 'find', 'ls', 'web_search', 'fetch_content'],
  refuter: ['read', 'bash', 'grep', 'find', 'ls'],
  debugger: ['read', 'bash', 'edit', 'write', 'grep', 'find', 'ls'],
  builder: ['read', 'bash', 'edit', 'write', 'grep', 'find', 'ls'],
};

test('C13 SKILL.md references every role file, and each parses and renders', () => {
  const dir = path.join(PACKAGE_ROOT, 'skills', 'crew');
  const skill = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8');
  const roles = loadRoles(PACKAGE_ROOT);
  assert.deepEqual(roles.map((r) => r.name).sort(), Object.keys(EXPECTED).sort());
  for (const role of roles) {
    assert.ok(skill.includes(`roles/${role.name}.md`), `SKILL.md mentions roles/${role.name}.md`);
    const c = parseFrontmatter(TARGETS.claude.render(role));
    for (const [k, v] of Object.entries(EXPECTED[role.name])) assert.equal(c.data[k], v, `${role.name}.${k}`);
    assert.ok(c.body.trim().length > 100);
    const t = parseToml(TARGETS.codex.render(role));
    assert.equal(t.developer_instructions, role.body);
    const pi = parseFrontmatter(TARGETS.pi.render(role));
    const piExtra = role.name === 'researcher' ? { async: true } : {};
    assert.deepEqual(pi.data, { name: role.name, description: role.description, tools: PI_TOOLS[role.name], ...piExtra });
  }
});

test('C46 no copilot references in the shipped surface', () => {
  const files = (p) => (fs.statSync(p).isDirectory() ? fs.readdirSync(p).flatMap((f) => files(path.join(p, f))) : [p]);
  const hits = ['src', 'bin', 'skills', 'package.json'].flatMap((p) => files(path.join(PACKAGE_ROOT, p)))
    .filter((f) => /copilot/i.test(fs.readFileSync(f, 'utf8')))
    .map((f) => path.relative(PACKAGE_ROOT, f));
  assert.deepEqual(hits, []);
});
