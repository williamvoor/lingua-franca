import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { main, PACKAGE_ROOT } from '../src/cli.mjs';
import { assertUnder, apply, plan } from '../src/install.mjs';
import { tmpHome, snapshot, fakeRoot, run } from './helpers.mjs';

const SKILLS = ['crew', 'crew-handoff', 'crew-takeover', 'domain-modeling', 'grill-with-docs', 'grilling'];
const backups = (home) => {
  const b = path.join(home, '.lingua-franca-backup');
  return fs.existsSync(b) ? fs.readdirSync(b) : [];
};

test('C6 link-skills: absent targets created, in ~/.agents/skills then ~/.claude/skills', () => {
  const home = tmpHome(), root = fakeRoot(PACKAGE_ROOT);
  const r = run(main, ['link-skills'], { home, root });
  assert.equal(r.code, 0, r.err);
  const lines = r.out.split('\n').filter((l) => l.startsWith('link'));
  const agentsIdx = lines.findIndex((l) => l.includes('/.agents/skills/'));
  const claudeIdx = lines.findIndex((l) => l.includes('/.claude/skills/'));
  assert.ok(agentsIdx >= 0 && claudeIdx > agentsIdx, 'agents dest first');
  for (const d of ['.agents/skills', '.claude/skills']) {
    for (const s of SKILLS) assert.equal(fs.readlinkSync(path.join(home, d, s)), path.join(root, 'skills', s));
  }
});

test('C6 ours-and-current is skipped, with no new backup on rerun', () => {
  const home = tmpHome(), root = fakeRoot(PACKAGE_ROOT);
  run(main, ['link-skills'], { home, root });
  const before = snapshot(home);
  const r = run(main, ['link-skills'], { home, root });
  assert.equal(r.code, 0);
  assert.deepEqual(snapshot(home), before);
  assert.deepEqual(backups(home), []);
});

test('C6 real dir, foreign symlink, broken symlink and chained symlink are backed up; non-owned untouched', () => {
  const home = tmpHome(), root = fakeRoot(PACKAGE_ROOT);
  const dir = path.join(home, '.claude', 'skills');
  fs.mkdirSync(path.join(dir, 'grilling'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'grilling', 'SKILL.md'), 'old');
  fs.mkdirSync(path.join(home, 'elsewhere'));
  fs.symlinkSync(path.join(home, 'elsewhere'), path.join(dir, 'domain-modeling'));
  fs.symlinkSync(path.join(home, 'missing'), path.join(dir, 'grill-with-docs'));
  const hop = path.join(home, 'hop');
  fs.symlinkSync(path.join(root, 'skills', 'crew'), hop);
  fs.symlinkSync(hop, path.join(dir, 'crew'));
  fs.mkdirSync(path.join(dir, 'find-skills'));
  fs.writeFileSync(path.join(dir, 'find-skills', 'SKILL.md'), 'mine');

  const r = run(main, ['link-skills'], { home, root });
  assert.equal(r.code, 0, r.err);
  for (const s of SKILLS) assert.equal(fs.readlinkSync(path.join(dir, s)), path.join(root, 'skills', s));
  assert.equal(fs.readFileSync(path.join(dir, 'find-skills', 'SKILL.md'), 'utf8'), 'mine');

  const [stamp] = backups(home);
  assert.match(stamp, /^\d{4}-\d\d-\d\dT.*-\d+$/);
  const bdir = path.join(home, '.lingua-franca-backup', stamp, dir.replaceAll('/', '_'));
  assert.deepEqual(fs.readdirSync(bdir).sort(), ['crew', 'domain-modeling', 'grill-with-docs', 'grilling']);
  assert.equal(fs.readFileSync(path.join(bdir, 'grilling', 'SKILL.md'), 'utf8'), 'old');
  assert.equal(fs.readlinkSync(path.join(bdir, 'crew')), hop);
  assert.equal(fs.readlinkSync(path.join(bdir, 'grill-with-docs')), path.join(home, 'missing'));
});

test('C6 install-agents copy mode: rerun is current; edited file is backed up', () => {
  const home = tmpHome();
  fs.mkdirSync(path.join(home, '.claude'));
  assert.equal(run(main, ['install-agents'], { home }).code, 0);
  const scout = path.join(home, '.claude', 'agents', 'scout.md');
  assert.ok(fs.lstatSync(scout).isFile());
  const before = snapshot(home);
  run(main, ['install-agents'], { home });
  assert.deepEqual(snapshot(home), before);
  fs.writeFileSync(scout, 'edited');
  run(main, ['install-agents'], { home });
  assert.equal(backups(home).length, 1);
  assert.notEqual(fs.readFileSync(scout, 'utf8'), 'edited');
});

test('C6 link-skills refuses when a destination dir is a symlink into the repo', () => {
  const home = tmpHome(), root = fakeRoot(PACKAGE_ROOT);
  fs.mkdirSync(path.join(home, '.claude'));
  fs.symlinkSync(path.join(root, 'skills'), path.join(home, '.claude', 'skills'));
  const r = run(main, ['link-skills'], { home, root });
  assert.equal(r.code, 1);
  assert.match(r.err, /symlink into this repo/);
});

test('C7 --link creates symlinks resolving into the repo dist', () => {
  const home = tmpHome(), root = fakeRoot(PACKAGE_ROOT);
  const r = run(main, ['install-agents', '--link', '--harness', 'claude,codex,pi'], { home, root });
  assert.equal(r.code, 0, r.err);
  for (const [h, d, f] of [['claude', '.claude', 'scout.md'], ['codex', '.codex', 'scout.toml'],
    ['pi', '.pi/agent', 'scout.md']]) {
    const t = path.join(home, d, 'agents', f);
    assert.ok(fs.lstatSync(t).isSymbolicLink());
    assert.equal(fs.realpathSync(t), path.join(root, 'dist', h, f));
  }
});

test('C7 --link and link-skills refuse outside a git clone', () => {
  const home = tmpHome(), root = fakeRoot(PACKAGE_ROOT, { git: false });
  assert.match(run(main, ['install-agents', '--link', '--harness', 'claude'], { home, root }).err, /git clone/);
  assert.match(run(main, ['link-skills'], { home, root }).err, /git clone/);
  assert.deepEqual(snapshot(home), { '.': 'dir' });
});

test('C8 --dry-run changes nothing on disk (home and repo)', () => {
  const home = tmpHome(), root = fakeRoot(PACKAGE_ROOT);
  fs.mkdirSync(path.join(home, '.claude', 'skills', 'grilling'), { recursive: true });
  fs.mkdirSync(path.join(home, '.codex'));
  const before = snapshot(home), rootBefore = snapshot(root);
  for (const argv of [['link-skills', '--dry-run'], ['install-agents', '--dry-run'], ['install-agents', '--link', '--dry-run'],
    ['install-agents', '--harness', 'pi', '--dry-run']]) {
    const r = run(main, argv, { home, root });
    assert.equal(r.code, 0, `${argv}: ${r.err}`);
    assert.ok(r.out.length > 0);
  }
  assert.deepEqual(snapshot(home), before);
  assert.deepEqual(snapshot(root), rootBefore);
});

test('C9 harness detection: missing ~/.codex skips Codex unless asked', () => {
  const home = tmpHome();
  fs.mkdirSync(path.join(home, '.claude'));
  run(main, ['install-agents'], { home });
  assert.ok(fs.existsSync(path.join(home, '.claude', 'agents', 'scout.md')));
  assert.ok(!fs.existsSync(path.join(home, '.codex')));
  assert.ok(!fs.existsSync(path.join(home, '.copilot')));
  run(main, ['install-agents', '--harness', 'codex'], { home });
  assert.ok(fs.existsSync(path.join(home, '.codex', 'agents', 'scout.toml')));
});

test('C9 Pi is detected by ~/.pi/agent and installs into ~/.pi/agent/agents', () => {
  const home = tmpHome();
  fs.mkdirSync(path.join(home, '.pi'));
  run(main, ['install-agents'], { home });
  assert.ok(!fs.existsSync(path.join(home, '.pi', 'agent')), 'bare ~/.pi is not a Pi agent dir');
  fs.mkdirSync(path.join(home, '.pi', 'agent'));
  run(main, ['install-agents'], { home });
  assert.ok(fs.existsSync(path.join(home, '.pi', 'agent', 'agents', 'scout.md')));
});

test('C9 unknown harness is rejected', () => {
  assert.equal(run(main, ['install-agents', '--harness', 'gemini'], { home: tmpHome() }).code, 1);
});

test('C9 an empty --harness list is rejected', () => {
  const r = run(main, ['install-agents', '--harness', ' , '], { home: tmpHome() });
  assert.equal(r.code, 1);
  assert.match(r.err, /--harness needs a value/);
});

// C21: with a TTY and no --harness, install-agents asks which detected harnesses to use.
const askWith = (...answers) => {
  const prompts = [];
  return { prompts, ask: (q) => { prompts.push(q); return answers.length ? answers.shift() : null; } };
};
const homeWith = (...dirs) => {
  const home = tmpHome();
  for (const d of dirs) fs.mkdirSync(path.join(home, d), { recursive: true });
  return home;
};
const installed = (home) => ['.claude', '.codex', '.copilot', path.join('.pi', 'agent')]
  .filter((d) => fs.existsSync(path.join(home, d, 'agents')));

test('C21 picker lists only detected harnesses and installs the chosen ones', () => {
  const home = homeWith('.claude', '.codex', '.copilot');
  const { ask, prompts } = askWith('1,2');
  const r = run(main, ['install-agents'], { home, ask });
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /1\) claude/);
  assert.match(r.out, /2\) codex/);
  assert.doesNotMatch(r.out, /copilot/);
  assert.doesNotMatch(r.out, /\d\) pi/);
  assert.equal(prompts.length, 1);
  assert.deepEqual(installed(home), ['.claude', '.codex']);
  assert.deepEqual(fs.readdirSync(path.join(home, '.copilot')), [], '.copilot untouched');
});

test('C45 copilot is not a harness', () => {
  const home = homeWith('.copilot');
  const before = snapshot(home);
  const r = run(main, ['install-agents', '--harness', 'copilot', '--dry-run'], { home });
  assert.notEqual(r.code, 0);
  assert.match(r.err, /unknown harness "copilot"/);
  assert.deepEqual(snapshot(home), before);
});

test('C21 picker accepts names and "all"', () => {
  let home = homeWith('.claude', '.codex');
  run(main, ['install-agents'], { home, ask: askWith('codex').ask });
  assert.deepEqual(installed(home), ['.codex']);
  for (const answer of [' All ', 'codex, all']) {
    home = homeWith('.claude', '.codex');
    run(main, ['install-agents'], { home, ask: askWith(answer).ask });
    assert.deepEqual(installed(home), ['.claude', '.codex'], answer);
  }
});

test('C21 nothing is preselected: empty answer or EOF installs nothing', () => {
  for (const answer of ['', null]) {
    const home = homeWith('.claude', '.codex');
    const r = run(main, ['install-agents'], { home, ask: askWith(answer).ask });
    assert.equal(r.code, 0, r.err);
    assert.match(r.out, /nothing selected/);
    assert.deepEqual(installed(home), []);
  }
});

test('C21 a single detected harness is still asked about', () => {
  const home = homeWith('.claude');
  const { ask, prompts } = askWith('');
  run(main, ['install-agents'], { home, ask });
  assert.equal(prompts.length, 1);
  assert.deepEqual(installed(home), []);
});

test('C21 invalid answers re-prompt; undetected or unknown names are invalid', () => {
  const home = homeWith('.claude', '.codex');
  const { ask, prompts } = askWith('4', 'pi', 'gemini', '1');
  const r = run(main, ['install-agents'], { home, ask });
  assert.equal(r.code, 0, r.err);
  assert.equal(prompts.length, 4);
  assert.match(r.out, /invalid/);
  assert.deepEqual(installed(home), ['.claude']);
});

test('C21 --harness skips the picker', () => {
  const home = homeWith('.claude', '.codex');
  const { ask, prompts } = askWith('1');
  run(main, ['install-agents', '--harness', 'codex'], { home, ask });
  assert.equal(prompts.length, 0);
  assert.deepEqual(installed(home), ['.codex']);
});

test('C21 no TTY (ask null) installs into every detected harness', () => {
  const home = homeWith('.claude', '.codex');
  const r = run(main, ['install-agents'], { home });
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /installing into detected harnesses: claude, codex/);
  assert.deepEqual(installed(home), ['.claude', '.codex']);
});

test('C21 no detected harness: no prompt, nothing to do', () => {
  const home = tmpHome();
  const { ask, prompts } = askWith('1');
  const r = run(main, ['install-agents'], { home, ask });
  assert.equal(prompts.length, 0);
  assert.match(r.out, /no harness config directory found/);
});

test('C21 --dry-run still asks, and writes nothing', () => {
  const home = homeWith('.claude', '.codex');
  const before = snapshot(home);
  const { ask, prompts } = askWith('all');
  const r = run(main, ['install-agents', '--dry-run'], { home, ask });
  assert.equal(prompts.length, 1);
  assert.match(r.out, /\.claude\/agents\/scout\.md/);
  assert.match(r.out, /\.codex\/agents\/scout\.toml/);
  assert.deepEqual(snapshot(home), before);
});

test('C10 install code writes only under the injected home', () => {
  const home = tmpHome();
  assert.throws(() => assertUnder(home, path.join(home, '..', 'x')), /outside/);
  assert.throws(() => assertUnder(home, home), /outside/);
  assertUnder(home, path.join(home, '.claude', 'agents', 'x.md'));
  const outside = path.join(path.dirname(home), 'lf-outside-' + process.pid);
  const items = [{ dir: outside, name: 'x', want: { kind: 'file', content: 'x' } }];
  assert.throws(() => apply(plan(items), { home }), /outside/);
  assert.ok(!fs.existsSync(outside));
});

test('C6 link-skills handles ~/.claude/skills aliased to ~/.agents/skills', () => {
  const home = tmpHome(), root = fakeRoot(PACKAGE_ROOT);
  fs.mkdirSync(path.join(home, '.agents', 'skills'), { recursive: true });
  fs.mkdirSync(path.join(home, '.claude'));
  fs.symlinkSync(path.join(home, '.agents', 'skills'), path.join(home, '.claude', 'skills'));
  const r = run(main, ['link-skills'], { home, root });
  assert.equal(r.code, 0, r.err);
  for (const s of SKILLS) assert.equal(fs.readlinkSync(path.join(home, '.agents', 'skills', s)), path.join(root, 'skills', s));
  assert.deepEqual(backups(home), []);
});

// C27: `install` runs skills.sh for the skills, then installs agents, into one set of harnesses.
const execWith = (status = 0) => {
  const calls = [];
  return { calls, exec: (cmd, args) => { calls.push([cmd, ...args]); return status; } };
};
// Role names straight from the role files, so adding a role doesn't break these tests.
const ROLE_LIST = fs.readdirSync(path.join(PACKAGE_ROOT, 'skills', 'crew', 'roles'))
  .filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)).sort().join(', ');
// C39: skills.sh pinned exactly; skills from the tag matching the CLI's own version.
const VERSION = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8')).version;
const SKILLS_BASE = ['npx', '--yes', 'skills@1.9.1', 'add', `williamvoor/lingua-franca#v${VERSION}`, '-g', '--skill', '*'];
const SKILLS_CMD = [...SKILLS_BASE, '-y'];

test('C27 install runs skills.sh with mapped agents, then installs agents into the same harnesses', () => {
  const home = homeWith('.claude', '.codex', '.copilot', path.join('.pi', 'agent'));
  const { exec, calls } = execWith(0);
  const r = run(main, ['install', '--harness', 'claude,codex,pi'], { home, exec });
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(calls, [[...SKILLS_CMD, '-a', 'claude-code', '-a', 'codex', '-a', 'pi']]);
  assert.ok(!calls.flat().includes('github-copilot'));
  assert.deepEqual(installed(home), ['.claude', '.codex', path.join('.pi', 'agent')]);
});

test('C27 install without --harness or a terminal ignores a detected ~/.copilot', () => {
  const home = homeWith('.claude', '.copilot');
  const { exec, calls } = execWith(0);
  const r = run(main, ['install'], { home, exec });
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(calls, [[...SKILLS_CMD, '-a', 'claude-code']]);
  assert.ok(!fs.existsSync(path.join(home, '.copilot', 'agents')));
  assert.deepEqual(installed(home), ['.claude']);
});

test('C27 install on a terminal lets skills.sh prompt, then asks for the agents', () => {
  const home = homeWith('.claude', '.codex');
  const order = [];
  const ask = (q) => { order.push('ask'); return 'codex'; };
  const exec = (cmd, args) => { order.push([cmd, ...args]); return 0; };
  const r = run(main, ['install'], { home, ask, exec });
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(order, [SKILLS_BASE, 'ask'], 'skills.sh runs without -y/-a, before our prompt');
  assert.ok(r.out.includes(`==> Skills installed\n==> Installing subagents (${ROLE_LIST})\n`), r.out);
  assert.match(r.out, /==> Subagents installed$/);
  assert.deepEqual(installed(home), ['.codex']);
});

test('C27 install with --harness on a terminal does not prompt', () => {
  const home = homeWith('.claude', '.codex');
  const { ask, prompts } = askWith('codex');
  const { exec, calls } = execWith(0);
  assert.equal(run(main, ['install', '--harness', 'claude'], { home, ask, exec }).code, 0);
  assert.equal(prompts.length, 0);
  assert.deepEqual(calls, [[...SKILLS_CMD, '-a', 'claude-code']]);
  assert.deepEqual(installed(home), ['.claude']);
});

test('C27 install on a terminal with nothing picked for agents installs only the skills', () => {
  const home = homeWith('.claude');
  const { exec, calls } = execWith(0);
  const r = run(main, ['install'], { home, ask: askWith('').ask, exec });
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(calls, [SKILLS_BASE]);
  assert.deepEqual(installed(home), []);
  assert.match(r.out, /==> No subagents installed/);
});

test('C27 install on a terminal stops when skills.sh fails, before asking', () => {
  const home = homeWith('.claude');
  const { ask, prompts } = askWith('claude');
  const r = run(main, ['install'], { home, ask, exec: execWith(1).exec });
  assert.equal(r.code, 1);
  assert.equal(prompts.length, 0);
  assert.deepEqual(installed(home), []);
});

test('C27 install without a TTY uses every detected harness', () => {
  const home = homeWith('.claude', '.codex');
  const { exec, calls } = execWith(0);
  assert.equal(run(main, ['install'], { home, exec }).code, 0);
  assert.deepEqual(calls, [[...SKILLS_CMD, '-a', 'claude-code', '-a', 'codex']]);
  assert.deepEqual(installed(home), ['.claude', '.codex']);
});

test('C27 install stops when skills.sh fails, installing no agents', () => {
  const home = homeWith('.claude');
  const r = run(main, ['install', '--harness', 'claude'], { home, exec: execWith(3).exec });
  assert.equal(r.code, 1);
  assert.match(r.err, /skills\.sh failed \(exit 3\)/);
  assert.deepEqual(installed(home), []);
});

test('C27 install without a TTY and nothing detected runs nothing', () => {
  const home = tmpHome();
  const { exec, calls } = execWith(0);
  const r = run(main, ['install'], { home, exec });
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(calls, []);
  assert.deepEqual(installed(home), []);
});

test('C27 install --dry-run prints the skills.sh command and writes nothing', () => {
  const home = homeWith('.claude');
  const before = snapshot(home);
  const { exec, calls } = execWith(0);
  const r = run(main, ['install', '--harness', 'claude', '--dry-run'], { home, exec });
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(calls, []);
  assert.ok(r.out.includes(`would run: npx --yes skills@1.9.1 add williamvoor/lingua-franca#v${VERSION} -g --skill '*' -y -a claude-code`), r.out);
  assert.match(r.out, /\.claude\/agents\/scout\.md/);
  assert.ok(r.out.indexOf('would run:') < r.out.indexOf('scout.md'), 'skills step comes first');
  const steps = r.out.split('\n').filter((l) => l.startsWith('==> '));
  assert.deepEqual(steps, ['==> Installing skills (via skills.sh)', '==> Skills installed (dry run: nothing changed)', `==> Installing subagents (${ROLE_LIST})`, '==> Subagents installed (dry run: nothing changed)']);
  assert.deepEqual(snapshot(home), before);
});

test('C27 install rejects --link', () => {
  const r = run(main, ['install', '--link'], { home: tmpHome(), exec: execWith(0).exec });
  assert.equal(r.code, 1);
  assert.match(r.err, /install does not take --link/);
});

test('C41 apply refuses a target outside its dir, before any action', () => {
  const home = tmpHome();
  const dir = path.join(home, '.claude', 'agents');
  const before = snapshot(home);
  const actions = plan([
    { dir, name: 'ok.md', want: { kind: 'file', content: 'x' } },
    { dir, name: '../escape.md', want: { kind: 'file', content: 'x' } },
  ]);
  assert.throws(() => apply(actions, { home }), /refusing to touch/);
  assert.deepEqual(snapshot(home), before);
  assert.ok(!fs.existsSync(path.join(home, '.claude', 'escape.md')));
});
