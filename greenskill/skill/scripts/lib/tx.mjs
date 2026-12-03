import { createHash, randomUUID } from 'node:crypto';
import { constants, lstatSync, mkdirSync, openSync, closeSync, fchmodSync, fstatSync,
  readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { unifiedDiff } from './diff.mjs';

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const equal = (a, b) => a.sha256 === b.sha256 && a.mode === b.mode;
const idPattern = /^[a-f0-9-]{36}$/;

function inspect(path, directory) {
  const stat = lstatSync(path);
  if (stat.isSymbolicLink() || !(directory ? stat.isDirectory() : stat.isFile())) {
    throw Error(`Expected a real ${directory ? 'directory' : 'regular file'}: ${path}`);
  }
  return stat;
}

function readFile(path) {
  inspect(path, false);
  const fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile()) throw Error(`Expected a regular file: ${path}`);
    const bytes = readFileSync(fd);
    return { bytes, sha256: hash(bytes), mode: stat.mode & 0o7777 };
  } finally {
    closeSync(fd);
  }
}

function fileWithin(root, path) {
  const parts = path.split(sep);
  if (!path || isAbsolute(path) || parts.some((part) => !part || part === '..' || part === '.') ||
      ['.greenskill', '.git'].includes(parts[0].toLowerCase())) {
    throw Error(`File outside transaction scope: ${path}`);
  }
  let current = root;
  for (const part of parts.slice(0, -1)) {
    current = join(current, part);
    inspect(current, true);
  }
  return join(root, path);
}

function store(root, create = false) {
  const green = join(root, '.greenskill');
  const tx = join(green, 'tx');
  function directory(path) {
    if (create) {
      try { mkdirSync(path, { mode: 0o700 }); }
      catch (error) { if (error.code !== 'EEXIST') throw error; }
    }
    inspect(path, true);
  }
  directory(green);
  if (create) {
    const ignore = join(green, '.gitignore');
    try { writeFileSync(ignore, '*\n', { flag: 'wx' }); }
    catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const { bytes } = readFile(ignore);
      if (bytes.toString().trim() !== '*') throw Error(`Expected a wildcard .gitignore: ${ignore}`);
    }
  }
  directory(tx);
  return tx;
}

function atomicWrite(path, content) {
  const temp = join(dirname(path), `snapshot-${randomUUID()}.tmp`);
  try {
    writeFileSync(temp, content, { flag: 'wx', mode: 0o600 });
    renameSync(temp, path);
  } finally { rmSync(temp, { force: true }); }
}

function saveMetadata(directory, metadata) {
  atomicWrite(join(directory, 'metadata.json'), JSON.stringify(metadata, null, 2));
}

export function begin(files, { root = process.cwd(), label = null } = {}) {
  if (!files.length) throw Error('Specify at least one transaction file');
  const absolute = realpathSync(root);
  const paths = [...new Set(files.map((file) => relative(resolve(root), resolve(root, file))))];
  for (const path of paths) inspect(fileWithin(absolute, path), false);
  const base = store(absolute, true);
  const lock = join(base, 'begin-lock');
  mkdirSync(lock, { mode: 0o700 });
  try {
    const pathKey = (path) => process.platform === 'win32' || process.platform === 'darwin' ? path.toLowerCase() : path;
    const requested = new Set(paths.map(pathKey));
    for (const id of readdirSync(base).filter((entry) => idPattern.test(entry))) {
      const existing = join(base, id);
      inspect(existing, true);
      const metadata = JSON.parse(readFile(join(existing, 'metadata.json')).bytes);
      if (metadata.state !== 'open') continue;
      const held = metadata.files.find(({ path }) => requested.has(pathKey(path)));
      if (held) throw Error(`File already held by open transaction ${id}: ${held.path}`);
    }
    return snapshot(paths.map((path) => ({ path, ...readFile(fileWithin(absolute, path)) })), base, label);
  } finally { rmSync(lock, { recursive: true, force: true }); }
}

function snapshot(originals, base, label) {
  const id = randomUUID();
  const directory = join(base, id);
  mkdirSync(directory, { mode: 0o700 });
  try {
    const metadata = { id, label, state: 'open', files: originals.map(({ path, sha256, mode }, index) => {
      writeFileSync(join(directory, `original-${index}`), originals[index].bytes, { flag: 'wx', mode: 0o600 });
      return { path, sha256, mode };
    }) };
    saveMetadata(directory, metadata);
    return metadata;
  } catch (error) {
    rmSync(directory, { recursive: true, force: true });
    throw error;
  }
}

function restore(path, original, current, root, relativePath) {
  const temp = join(dirname(path), `.greenskill-${randomUUID()}.tmp`);
  try {
    const fd = openSync(temp, 'wx', 0o600);
    try {
      writeFileSync(fd, original.bytes);
      fchmodSync(fd, original.mode);
    } finally { closeSync(fd); }
    if (!equal(readFile(fileWithin(root, relativePath)), current)) {
      throw Error(`File changed during rollback: ${relativePath}`);
    }
    renameSync(temp, path);
  } finally {
    rmSync(temp, { force: true });
  }
}

export function transaction(action, id, { root = process.cwd() } = {}) {
  if (!idPattern.test(id)) throw Error('Invalid transaction ID');
  const absolute = realpathSync(root);
  const directory = join(store(absolute), id);
  inspect(directory, true);
  const lock = join(directory, 'lock');
  mkdirSync(lock, { mode: 0o700 });
  try {
    const metadata = JSON.parse(readFile(join(directory, 'metadata.json')).bytes);
    if (metadata.id !== id) throw Error('Transaction ID mismatch');
    if (['commit', 'rollback'].includes(action) && metadata.state !== 'open') {
      throw Error(`Transaction is already ${metadata.state}`);
    }
    const files = metadata.files.map((original, index) => {
      const path = fileWithin(absolute, original.path);
      const current = readFile(path);
      const snapshotPath = join(directory, `original-${index}`);
      const saved = readFile(snapshotPath);
      if (saved.sha256 !== original.sha256) throw Error(`Invalid snapshot: ${original.path}`);
      return { path, original: { ...original, bytes: saved.bytes }, current, index, snapshotPath,
        changed: !equal(current, original) };
    });
    if (metadata.state === 'open' && ['status', 'diff'].includes(action)) {
      metadata.checkpoint = files.map(({ current: { sha256, mode } }) => ({ sha256, mode }));
      saveMetadata(directory, metadata);
    }
    if (action === 'status') return { id, state: metadata.state, files: files.map(({ original, changed, snapshotPath }) =>
      ({ path: original.path, status: changed ? 'changed' : 'unchanged', snapshotPath, mode: original.mode })) };
    const changed = files.filter((file) => file.changed);
    const patch = changed.map(({ original, current }) => {
      const path = original.path.split(sep).join('/');
      const mode = (item) => (0o100000 | item.mode).toString(8);
      const modeChange = original.mode === current.mode ? ''
        : `diff --git ${JSON.stringify('a/' + path)} ${JSON.stringify('b/' + path)}\nold mode ${mode(original)}\nnew mode ${mode(current)}\n`;
      return modeChange + unifiedDiff(path, original.bytes, current.bytes);
    }).join('');
    if (action === 'diff') return patch;
    // Rollback and commit both act only on the reviewed (benchmarked) bytes.
    const stale = metadata.checkpoint && files.find(({ index, current }) => !equal(current, metadata.checkpoint[index]));
    if (stale) throw Error(`File changed since the last checkpoint: ${stale.original.path}`);
    if (action === 'rollback') {
      const attempt = join(directory, `rejected-${randomUUID()}`);
      mkdirSync(attempt, { mode: 0o700 });
      for (const { index, current } of changed) {
        writeFileSync(join(attempt, `current-${index}`), current.bytes, { flag: 'wx', mode: 0o600 });
      }
      writeFileSync(join(attempt, 'modes.json'), JSON.stringify(changed.map(({ index, current }) =>
        ({ index, mode: current.mode }))), { flag: 'wx', mode: 0o600 });
      writeFileSync(join(attempt, '.rejected.patch'), patch, { flag: 'wx', mode: 0o600 });
      const patchPath = join(directory, '.rejected.patch');
      atomicWrite(patchPath, patch);
      for (const { path, original, current } of changed) restore(path, original, current, absolute, original.path);
      metadata.state = 'rolled-back';
      saveMetadata(directory, metadata);
      return { id, state: metadata.state, patch: patchPath };
    }
    if (action !== 'commit') throw Error(`Unknown transaction action: ${action}`);
    const patchPath = join(directory, 'final.patch');
    atomicWrite(patchPath, patch);
    metadata.state = 'kept';
    saveMetadata(directory, metadata);
    return { id, state: metadata.state, patch: patchPath };
  } finally {
    rmSync(lock, { recursive: true, force: true });
  }
}
