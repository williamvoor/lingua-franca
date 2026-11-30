import YAML from 'yaml';

const FENCE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

/** Split a markdown file into its YAML frontmatter object and its body. */
export function parseFrontmatter(text) {
  const m = text.match(FENCE);
  if (!m) throw new Error('missing YAML frontmatter');
  const data = YAML.parse(m[1]) ?? {};
  if (typeof data !== 'object' || Array.isArray(data)) throw new Error('frontmatter must be a map');
  return { data, body: text.slice(m[0].length) };
}

export const HARNESSES = ['claude', 'codex', 'copilot', 'pi'];
const NAME = /^[a-z0-9][a-z0-9-]*$/;

/** Parse a role file: name and description are required; harness blocks are optional maps. */
export function parseRole(text, source = 'role') {
  const { data, body } = parseFrontmatter(text);
  for (const key of ['name', 'description']) {
    if (typeof data[key] !== 'string' || data[key].trim() === '') {
      throw new Error(`${source}: frontmatter field "${key}" is required`);
    }
  }
  // The name becomes a file name in each harness's agents dir, so it must be a plain slug.
  if (!NAME.test(data.name)) throw new Error(`${source}: frontmatter field "name" must match ${NAME.source}`);
  for (const h of HARNESSES) {
    const block = data[h];
    if (block != null && (typeof block !== 'object' || Array.isArray(block))) {
      throw new Error(`${source}: "${h}" must be a map of native fields`);
    }
  }
  return { name: data.name, description: data.description, blocks: data, body };
}
