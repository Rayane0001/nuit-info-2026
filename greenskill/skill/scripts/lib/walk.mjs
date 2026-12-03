import { constants, existsSync, lstatSync, openSync, fstatSync, readFileSync, readSync, closeSync, readdirSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { languageFor } from './langs.mjs';

// The installed skill (its code and positive fixtures) must not pollute a scan of its host repo;
// inside the GreenSkill project (marker: package.json named "greenskill"), neither must its demos.
const self = realpathSync(fileURLToPath(new URL('../..', import.meta.url)));
const selfDirs = new Set([self]);
const marker = join(dirname(self), 'package.json');
if (existsSync(marker)) {
  // A host's own unreadable package.json is not ours to judge: it only means "not the GreenSkill project".
  try { if (JSON.parse(readFileSync(marker, 'utf8')).name === 'greenskill') selfDirs.add(dirname(self)); } catch {}
}

const ignored = new Set(['.git', 'node_modules', 'vendor', 'dist', 'build', '.svelte-kit']);
const outside = path => path === '..' || path.startsWith('..' + sep) || isAbsolute(path);

export function walk(root, paths, { maxBytes = 512 * 1024, langs } = {}) {
  const skipped = [];
  const excluded = {};
  let unsupported = 0;
  const files = [];
  const visited = new Set();
  let bytesRead = 0;

  function visit(path, explicit = false) {
    const name = relative(root, path);
    if (visited.has(path)) return;
    visited.add(path);
    const skip = reason => skipped.push({ path: name.split(sep).join('/'), reason });
    const exclude = reason => { excluded[reason] = (excluded[reason] ?? 0) + 1; };
    if (name.split(sep).some(part => ignored.has(part))) return exclude('ignored-dir');

    let stat;
    try {
      stat = lstatSync(path);
      if (stat.isSymbolicLink()) return skip('symlink');
      if (realpathSync(path) !== path) return skip('symlink');
    } catch (error) {
      if (explicit) throw error;
      return skip('unreadable');
    }
    if (stat.isDirectory()) {
      if (selfDirs.has(path) && !explicit) return exclude('greenskill-self');
      let children;
      try {
        children = readdirSync(path).sort();
      } catch (error) {
        if (explicit) throw error;
        return skip('unreadable');
      }
      for (const child of children) visit(resolve(path, child));
      return;
    }

    if (!stat.isFile()) return skip('unreadable');
    if (/\.min\.[^.]+$/i.test(name)) return exclude('minified');
    const lang = languageFor(name);
    if (stat.size > maxBytes) return skip('too-large');
    if (!lang) {
      unsupported++;
      return;
    }
    if (langs && !langs.has(lang)) return exclude('language-filter');
    let buffer;
    try {
      const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      try {
        const opened = fstatSync(fd);
        if (!opened.isFile() || opened.ino !== stat.ino || opened.dev !== stat.dev) return skip('unreadable');
        if (opened.size > maxBytes) return skip('too-large');
        buffer = Buffer.alloc(opened.size + 1);
        let length = 0;
        while (length < buffer.length) {
          const count = readSync(fd, buffer, length, buffer.length - length);
          if (!count) break;
          length += count;
        }
        bytesRead += length;
        if (length > opened.size) return skip('unreadable');
        buffer = buffer.subarray(0, length);
      } finally {
        closeSync(fd);
      }
    } catch (error) {
      if (explicit) throw error;
      return skip('unreadable');
    }

    let source;
    try {
      if (buffer.includes(0)) return skip('binary');
      source = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    } catch {
      return skip('binary');
    }
    if (source.length > 2000 && source.split('\n').some(line => line.length > 2000 && !/\s{2,}/.test(line))) {
      return exclude('minified');
    }
    files.push({ file: name.split(sep).join('/'), lang, source });
  }

  for (const input of paths) {
    const path = resolve(root, input);
    const name = relative(root, path);
    if (outside(name)) throw new Error(`Path outside root: ${input}`);
    let parent = root;
    let linked = false;
    for (const part of name.split(sep).slice(0, -1)) {
      parent = resolve(parent, part);
      if (lstatSync(parent).isSymbolicLink()) {
        skipped.push({ path: name.split(sep).join('/'), reason: 'symlink' });
        linked = true;
        break;
      }
    }
    if (!linked) visit(path, true);
  }
  return { files, skipped, unsupported, excluded, bytesRead };
}
