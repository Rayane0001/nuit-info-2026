import { extname } from 'node:path';

export const languages = {
  javascript: ['js', 'mjs', 'cjs', 'jsx'],
  typescript: ['ts', 'mts', 'cts', 'tsx'],
  svelte: ['svelte'],
  python: ['py', 'pyw'],
  csharp: ['cs'],
  java: ['java'],
  c: ['c', 'h'],
  sql: ['sql'],
  go: ['go'],
  php: ['php'],
  rust: ['rs'],
  cpp: ['cpp', 'cc', 'cxx', 'hh', 'hpp', 'hxx'],
};

export const support = Object.fromEntries(Object.keys(languages).map((lang, index) =>
  [lang, index < 8 ? 'verified' : 'static']));

export function languageFor(path) {
  const extension = extname(path).slice(1).toLowerCase();
  return Object.keys(languages).find(lang => languages[lang].includes(extension)) ?? null;
}
