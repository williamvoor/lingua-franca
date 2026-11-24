import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function tmpHome() {
  return fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'lf-home-')));
}

/** Snapshot every path under root with its type and content/link target. */
export function snapshot(root) {
  const out = {};
  const walk = (p) => {
    const st = fs.lstatSync(p);
    const rel = path.relative(root, p) || '.';
    if (st.isSymbolicLink()) out[rel] = 'link:' + fs.readlinkSync(p);
    else if (st.isDirectory()) { out[rel] = 'dir'; for (const n of fs.readdirSync(p)) walk(path.join(p, n)); }
    else out[rel] = 'file:' + fs.readFileSync(p, 'utf8');
  };
  walk(root);
  return out;
}

/** A fake package root: a copy of the repo's skills, optionally with a .git dir. */
export function fakeRoot(repo, { git = true } = {}) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'lf-root-')));
  fs.cpSync(path.join(repo, 'skills'), path.join(root, 'skills'), { recursive: true });
  if (git) fs.mkdirSync(path.join(root, '.git'));
  return root;
}

/** Run main with captured output. No TTY prompt unless the test passes `ask`. */
export function run(main, argv, opts) {
  const out = [], err = [];
  const code = main(argv, { ask: null, ...opts, out: (s) => out.push(s), err: (s) => err.push(s) });
  return { code, out: out.join('\n'), err: err.join('\n') };
}
