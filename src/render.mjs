import YAML from 'yaml';

function markdown(role, harness) {
  const fm = { name: role.name, description: role.description, ...(role.blocks[harness] ?? {}) };
  return `---\n${YAML.stringify(fm, { lineWidth: 0 })}---\n${role.body}`;
}

export const renderClaude = (role) => markdown(role, 'claude');
export const renderCopilot = (role) => markdown(role, 'copilot');
export const renderPi = (role) => markdown(role, 'pi');

const BARE_KEY = /^[A-Za-z0-9_-]+$/;
const tomlKey = (k) => (BARE_KEY.test(k) ? k : tomlString(k));

function escapeChar(c) {
  const code = c.charCodeAt(0);
  return code < 0x10 ? `\\u000${code.toString(16)}` : `\\u00${code.toString(16)}`;
}

function tomlString(s) {
  return '"' + s.replace(/[\\"]/g, (c) => '\\' + c).replace(/\n/g, '\\n').replace(/\t/g, '\\t')
    .replace(/[\x00-\x1f\x7f]/g, escapeChar) + '"';
}

/** Multi-line basic string. Every backslash and quote is escaped, so `"""` can never close it early. */
function tomlMultiline(s) {
  const esc = s.replace(/[\\"]/g, (c) => '\\' + c).replace(/\r/g, '\\r')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, escapeChar);
  return `"""\n${esc}"""`;
}

const isTable = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function tomlValue(v, where) {
  if (typeof v === 'string') return tomlString(v);
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new Error(`${where}: non-finite number`);
    return String(v);
  }
  if (Array.isArray(v)) return `[${v.map((x, i) => tomlValue(x, `${where}[${i}]`)).join(', ')}]`;
  if (isTable(v)) {
    return `{ ${Object.entries(v).map(([k, x]) => `${tomlKey(k)} = ${tomlValue(x, `${where}.${k}`)}`).join(', ')} }`;
  }
  throw new Error(`${where}: unsupported TOML value ${v}`);
}

function tomlTable(path, obj, out) {
  const scalars = Object.entries(obj).filter(([, v]) => !isTable(v));
  const tables = Object.entries(obj).filter(([, v]) => isTable(v));
  out.push('', `[${path.map(tomlKey).join('.')}]`);
  for (const [k, v] of scalars) out.push(`${tomlKey(k)} = ${tomlValue(v, k)}`);
  for (const [k, v] of tables) tomlTable([...path, k], v, out);
}

/** Codex TOML: name, description, developer_instructions, scalar fields, then tables. */
export function renderCodex(role) {
  const block = role.blocks.codex ?? {};
  for (const k of ['name', 'description', 'developer_instructions']) {
    if (k in block) throw new Error(`${role.name}: codex block may not set "${k}"`);
  }
  const out = [
    `name = ${tomlString(role.name)}`,
    `description = ${tomlString(role.description)}`,
    `developer_instructions = ${tomlMultiline(role.body)}`,
  ];
  for (const [k, v] of Object.entries(block)) if (!isTable(v)) out.push(`${tomlKey(k)} = ${tomlValue(v, k)}`);
  for (const [k, v] of Object.entries(block)) if (isTable(v)) tomlTable([k], v, out);
  return out.join('\n') + '\n';
}

export const TARGETS = {
  claude: { file: (n) => `${n}.md`, render: renderClaude },
  codex: { file: (n) => `${n}.toml`, render: renderCodex },
  copilot: { file: (n) => `${n}.agent.md`, render: renderCopilot },
  pi: { file: (n) => `${n}.md`, render: renderPi },
};
