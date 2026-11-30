import fs from 'node:fs';
import path from 'node:path';

/** Throw unless `p` is inside `root`. Every write goes through this guard. */
export function assertUnder(root, p) {
  const rel = path.relative(path.resolve(root), path.resolve(p));
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`refusing to touch ${p}: outside ${root}`);
  }
}

function lstatOrNull(p) {
  try { return fs.lstatSync(p); } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
}

/**
 * Classify one target.
 * want = { kind: 'link', source } (source is a fully resolved absolute path)
 *      | { kind: 'file', content } (Buffer or string)
 * Returns 'absent' | 'current' | 'differing'.
 */
export function classify(target, want) {
  const st = lstatOrNull(target);
  if (!st) return 'absent';
  if (want.kind === 'link') {
    return st.isSymbolicLink() && fs.readlinkSync(target) === want.source ? 'current' : 'differing';
  }
  if (st.isFile()) {
    return fs.readFileSync(target).equals(Buffer.from(want.content)) ? 'current' : 'differing';
  }
  return 'differing';
}

export function backupRoot(home, now = new Date(), pid = process.pid) {
  const stamp = now.toISOString().replace(/[:.]/g, '-');
  return path.join(home, '.lingua-franca-backup', `${stamp}-${pid}`);
}

/**
 * Plan actions for owned names. items = [{ dir, name, want }].
 * Names not in `items` are never looked at.
 */
export function plan(items) {
  return items.map((it) => ({ ...it, target: path.join(it.dir, it.name), state: classify(path.join(it.dir, it.name), it.want) }));
}

/** Apply a plan. Logs each action through `log`. With dryRun nothing changes on disk. */
export function apply(actions, { home, dryRun = false, log = () => {}, backupDir = backupRoot(home) }) {
  // Check every target before acting on any: each must sit directly inside its own dir.
  for (const a of actions) {
    assertUnder(home, a.target);
    if (path.dirname(path.resolve(a.target)) !== path.resolve(a.dir)) {
      throw new Error(`refusing to touch ${a.target}: outside ${a.dir}`);
    }
  }
  for (const a of actions) {
    // Reclassify right before acting: an earlier action may have changed this path,
    // e.g. when two destination directories are aliases of each other.
    if (!dryRun) a.state = classify(a.target, a.want);
    if (a.state === 'current') { log(`skip     ${a.target} (up to date)`); continue; }
    if (a.state === 'differing') {
      const dest = path.join(backupDir, a.dir.replaceAll('/', '_'), a.name);
      assertUnder(home, dest);
      log(`backup   ${a.target} -> ${dest}`);
      if (!dryRun) {
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.renameSync(a.target, dest);
      }
    }
    if (a.want.kind === 'link') {
      log(`link     ${a.target} -> ${a.want.source}`);
      if (!dryRun) { fs.mkdirSync(a.dir, { recursive: true }); fs.symlinkSync(a.want.source, a.target); }
    } else {
      log(`write    ${a.target}`);
      if (!dryRun) { fs.mkdirSync(a.dir, { recursive: true }); fs.writeFileSync(a.target, a.want.content); }
    }
  }
}
