import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseRole, HARNESSES } from './frontmatter.mjs';
import { TARGETS } from './render.mjs';
import { plan, apply, assertUnder } from './install.mjs';

export const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Config directory per harness, relative to $HOME; agents go in its agents/ subdirectory.
// Pi's agent dir is ~/.pi/agent (PI_CODING_AGENT_DIR overrides it; not honoured here).
const HARNESS_HOME = { claude: '.claude', codex: '.codex', copilot: '.copilot', pi: path.join('.pi', 'agent') };

// skills.sh agent names for our harnesses, and the repo it installs the skills from.
const SKILLS_AGENT = { claude: 'claude-code', codex: 'codex', copilot: 'github-copilot', pi: 'pi' };
// skills.sh is pinned exactly and bumped by hand. Skills come from the tag matching this
// CLI's version, so a pinned CLI installs matching skills (the tag must exist).
const SKILLS_REPO = 'williamvoor/lingua-franca';
const SKILLS_PKG = 'skills@1.9.1';
const VERSION = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8')).version;
const SKILLS_SOURCE = `${SKILLS_REPO}#v${VERSION}`;

const USAGE = `usage: lingua-franca <command> [options]

commands:
  install [--harness claude,codex,copilot,pi] [--dry-run]
                                install the skills (through skills.sh), then the agents;
                                on a terminal without --harness, each step asks which harnesses
  build                         render agent definitions into ./dist/
  install-agents [--link] [--harness claude,codex,copilot,pi] [--dry-run]
                                without --harness, on a terminal, asks which detected harnesses to use
  link-skills [--dry-run]       (dev) symlink skills/* into ~/.agents/skills and ~/.claude/skills
`;

export function loadRoles(root) {
  const dir = path.join(root, 'skills', 'crew', 'roles');
  return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort()
    .map((f) => parseRole(fs.readFileSync(path.join(dir, f), 'utf8'), f));
}

/** Every render, as { harness, file, content }, without touching disk. */
function renderAll(root) {
  const roles = loadRoles(root);
  return HARNESSES.flatMap((h) => roles.map((role) => ({ harness: h, file: TARGETS[h].file(role.name), content: TARGETS[h].render(role) })));
}

const MANIFEST = '.lingua-franca-manifest.json';

function readManifest(outDir) {
  try {
    const list = JSON.parse(fs.readFileSync(path.join(outDir, MANIFEST), 'utf8'));
    return Array.isArray(list) ? list.filter((f) => typeof f === 'string') : [];
  } catch { return []; }
}

/**
 * Render every role for every harness into outDir/<harness>/. Files the previous build wrote
 * (listed in outDir's manifest) that no role produces now are deleted; nothing else is.
 * Returns the written paths.
 */
export function build(root, outDir) {
  const renders = renderAll(root);
  const current = renders.map((r) => `${r.harness}/${r.file}`).sort();
  const keep = new Set(current);
  // Only entries shaped <harness>/<file> that are regular files are pruned; anything else
  // (hand-edited, a directory, a path escaping dist/) is ignored.
  const stale = readManifest(outDir).filter((f) => {
    const [h, file, ...rest] = f.split('/');
    if (keep.has(f) || !HARNESSES.includes(h) || !file || rest.length || file === '.' || file === '..') return false;
    try { return fs.lstatSync(path.join(outDir, f)).isFile(); } catch { return false; }
  });
  for (const f of stale) {
    const p = path.join(outDir, f);
    assertUnder(outDir, p);
    fs.rmSync(p, { force: true });
  }
  const written = [];
  for (const r of renders) {
    const p = path.join(outDir, r.harness, r.file);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, r.content);
    written.push(p);
  }
  fs.writeFileSync(path.join(outDir, MANIFEST), JSON.stringify(current, null, 2) + '\n');
  return written;
}

const isGitClone = (root) => fs.existsSync(path.join(root, '.git'));

function parseArgs(args) {
  const opts = { link: false, dryRun: false, harness: null };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--link') opts.link = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--harness' || a.startsWith('--harness=')) {
      const v = a.includes('=') ? a.slice(a.indexOf('=') + 1) : args[++i];
      if (!v) throw new Error('--harness needs a value');
      opts.harness = v.split(',').map((s) => s.trim()).filter(Boolean);
      if (opts.harness.length === 0) throw new Error('--harness needs a value');
      for (const h of opts.harness) if (!HARNESSES.includes(h)) throw new Error(`unknown harness "${h}"`);
    } else throw new Error(`unknown option "${a}"`);
  }
  return opts;
}

/**
 * Read one line from the terminal, synchronously, so main() can stay synchronous.
 * Returns null on EOF.
 */
function ttyAsk(question) {
  process.stdout.write(question);
  const buf = Buffer.alloc(1);
  const bytes = [];
  const line = () => Buffer.from(bytes).toString('utf8');
  for (;;) {
    let n;
    try { n = fs.readSync(0, buf, 0, 1, null); } catch (e) {
      // fd 0 may be non-blocking if a parent set O_NONBLOCK; wait briefly instead of spinning.
      if (e.code === 'EAGAIN') { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20); continue; }
      throw e;
    }
    if (n === 0) return bytes.length ? line() : null;
    if (buf[0] === 0x0a) return line();
    bytes.push(buf[0]);
  }
}

/**
 * Ask which of the detected harnesses to install into. Nothing is preselected: an empty
 * answer or EOF selects none. Accepts numbers or names, comma- or space-separated, or "all".
 * Re-asks on an invalid answer.
 */
function pickHarnesses(detected, { ask, log }) {
  log('Detected harnesses:');
  detected.forEach((h, i) => log(`  ${i + 1}) ${h}`));
  for (;;) {
    const answer = ask('Install into which? Numbers or names, comma-separated, "all", or Enter for none: ');
    const tokens = (answer ?? '').toLowerCase().split(/[\s,]+/).filter(Boolean);
    if (tokens.includes('all')) return detected;
    const picked = new Set();
    const bad = tokens.filter((t) => {
      const h = /^\d+$/.test(t) ? detected[Number(t) - 1] : detected.find((d) => d === t);
      if (h) picked.add(h);
      return !h;
    });
    if (bad.length === 0) return detected.filter((h) => picked.has(h));
    log(`invalid choice: ${bad.join(', ')}`);
  }
}

/** The harnesses to install into: --harness, else the picker, else every detected one. [] means none. */
function resolveHarnesses(opts, { home, log, ask }) {
  if (opts.harness) return opts.harness;
  const detected = HARNESSES.filter((h) => fs.existsSync(path.join(home, HARNESS_HOME[h])));
  if (detected.length === 0) { log('no harness config directory found; nothing to do (use --harness)'); return []; }
  const harnesses = ask ? pickHarnesses(detected, { ask, log }) : detected;
  if (harnesses.length === 0) { log('nothing selected; nothing to do'); return []; }
  if (!ask) log(`installing into detected harnesses: ${harnesses.join(', ')} (use --harness to choose)`);
  return harnesses;
}

function installAgents(opts, { home, root, log, ask }) {
  if (opts.link && !isGitClone(root)) throw new Error(`--link needs a git clone; ${root} is not one`);
  const harnesses = resolveHarnesses(opts, { home, log, ask });
  if (harnesses.length) renderAndInstall(opts, harnesses, { home, root, log });
}

function renderAndInstall(opts, harnesses, { home, root, log }) {
  const roles = loadRoles(root);
  // --link renders into the clone's dist/; otherwise into a fresh temp dir, so an npx run
  // never writes into the user's working directory.
  const srcDir = opts.link ? path.join(fs.realpathSync(root), 'dist') : fs.mkdtempSync(path.join(os.tmpdir(), 'lingua-franca-'));
  try {
    if (!opts.link || !opts.dryRun) build(root, srcDir);
    const items = [];
    for (const h of harnesses) {
      const dir = path.join(home, HARNESS_HOME[h], 'agents');
      for (const role of roles) {
        const name = TARGETS[h].file(role.name);
        const source = path.join(srcDir, h, name);
        const want = opts.link ? { kind: 'link', source } : { kind: 'file', content: fs.readFileSync(source) };
        items.push({ dir, name, want });
      }
    }
    apply(plan(items), { home, dryRun: opts.dryRun, log });
  } finally {
    if (!opts.link) fs.rmSync(srcDir, { recursive: true, force: true });
  }
}

/**
 * Install skills through skills.sh, then agents. On a terminal without --harness, skills.sh shows
 * its own agent prompt, then we ask again for the agents: skills.sh does not report what was picked.
 * Otherwise the harnesses are resolved once and passed to skills.sh as -a.
 */
function install(opts, { home, root, log, ask, exec }) {
  if (opts.link) throw new Error('install does not take --link');
  const interactive = Boolean(ask) && !opts.harness;
  let harnesses = interactive ? null : resolveHarnesses(opts, { home, log, ask });
  if (harnesses?.length === 0) return 0;
  const dry = opts.dryRun ? ' (dry run: nothing changed)' : '';
  log('==> Installing skills (via skills.sh)');
  const args = ['--yes', SKILLS_PKG, 'add', SKILLS_SOURCE, '-g', '--skill', '*'];
  if (!interactive) args.push('-y', ...harnesses.flatMap((h) => ['-a', SKILLS_AGENT[h]]));
  if (opts.dryRun) log(`would run: npx ${args.map((a) => (a === '*' ? "'*'" : a)).join(' ')}`);
  else {
    const status = exec('npx', args);
    if (status !== 0) throw new Error(`skills.sh failed (exit ${status}); agents not installed`);
  }
  log(`==> Skills installed${dry}`);
  log(`==> Installing subagents (${loadRoles(root).map((r) => r.name).join(', ')})`);
  if (interactive) harnesses = resolveHarnesses(opts, { home, log, ask });
  if (harnesses.length === 0) { log('==> No subagents installed'); return 0; }
  log(`installing subagents into: ${harnesses.join(', ')}`);
  renderAndInstall(opts, harnesses, { home, root, log });
  log(`==> Subagents installed${dry}`);
  return 0;
}

/** Run a command with inherited stdio; returns its exit status. */
function spawnExec(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: 'inherit' });
  if (r.error) throw new Error(`could not run ${cmd}: ${r.error.message}`);
  if (r.signal) throw new Error(`${cmd} was killed by ${r.signal}; agents not installed`);
  return r.status ?? 1;
}

function linkSkills(opts, { home, root, log }) {
  if (!isGitClone(root)) throw new Error(`link-skills needs a git clone; ${root} is not one`);
  const realRoot = fs.realpathSync(root);
  const skillsDir = path.join(realRoot, 'skills');
  const names = fs.readdirSync(skillsDir).filter((n) => fs.existsSync(path.join(skillsDir, n, 'SKILL.md'))).sort();
  const dests = [path.join(home, '.agents', 'skills'), path.join(home, '.claude', 'skills')];
  for (const d of dests) {
    let st = null;
    try { st = fs.lstatSync(d); } catch {}
    if (st?.isSymbolicLink()) {
      let real;
      try { real = fs.realpathSync(d); } catch { throw new Error(`${d} is a broken symlink; fix or remove it first`); }
      if (real === realRoot || real.startsWith(realRoot + path.sep)) {
        throw new Error(`${d} is a symlink into this repo; refusing`);
      }
    }
  }
  const items = dests.flatMap((dir) => names.map((name) => ({ dir, name, want: { kind: 'link', source: path.join(skillsDir, name) } })));
  apply(plan(items), { home, dryRun: opts.dryRun, log });
}

/**
 * Run the CLI. Returns an exit code; never calls process.exit.
 * `ask` reads one answer from the user; null means no terminal (or CI is set), so install-agents
 * falls back to every detected harness instead of prompting. `exec(cmd, args)` runs a command
 * and returns its exit status; `install` uses it for skills.sh.
 */
export function main(argv, {
  home = process.env.HOME, root = PACKAGE_ROOT, cwd = process.cwd(), out = console.log, err = console.error,
  ask = process.stdin.isTTY && process.stdout.isTTY && !process.env.CI ? ttyAsk : null,
  exec = spawnExec,
} = {}) {
  const [cmd, ...rest] = argv;
  try {
    if (!home) throw new Error('HOME is not set');
    if (cmd === 'build') {
      if (rest.length) throw new Error(`build takes no options`);
      build(root, path.join(cwd, 'dist'));
      out('rendered agents into ./dist/');
      return 0;
    }
    if (cmd === 'install') return install(parseArgs(rest), { home, root, log: out, ask, exec });
    if (cmd === 'install-agents') { installAgents(parseArgs(rest), { home, root, log: out, ask }); return 0; }
    if (cmd === 'link-skills') {
      const opts = parseArgs(rest);
      if (opts.link || opts.harness) throw new Error('link-skills only takes --dry-run');
      linkSkills(opts, { home, root, log: out });
      return 0;
    }
    if (cmd === undefined || cmd === '--help' || cmd === '-h') { out(USAGE); return cmd ? 0 : 1; }
    err(`unknown command "${cmd}"\n\n${USAGE}`);
    return 1;
  } catch (e) {
    err(`lingua-franca: ${e.message}`);
    return 1;
  }
}
