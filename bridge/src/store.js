import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ensureDir } from './paths.js';

/**
 * Small JSON files in the data folder.
 *
 * @typedef {{
 *   claude?: { path?: string, home?: string },
 *   codex?: { path?: string, home?: string },
 *   opencode?: { path?: string },
 *   proxy?: string
 * }} Config Written only by `polyglot-bridge config`, never on behalf of the extension.
 *
 * @typedef {{
 *   version?: string,
 *   chromiumIds: string[],
 *   firefoxIds: string[],
 *   hostDir?: string,
 *   found?: Partial<Record<import('./constants.js').CliName, string>>
 * }} InstallRecord `found` holds where each CLI was when installing from a terminal, whose
 *   PATH is the user's real one.
 */

/** @param {string} file @returns {Record<string, any> | undefined} */
export function readJson(file) {
  try {
    const value = JSON.parse(readFileSync(file, 'utf8'));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

/** Write a whole file or nothing. Replaces a symlink instead of writing through it. */
export function writeFileAtomic(
  /** @type {string} */ file,
  /** @type {string} */ content,
  mode = 0o600
) {
  ensureDir(path.dirname(file));
  const temporary = `${file}.${process.pid}.tmp`;
  try {
    writeFileSync(temporary, content, { mode });
    renameSync(temporary, file);
  } catch (error) {
    rmSync(temporary, { force: true });
    throw error;
  }
}

export function writeJson(/** @type {string} */ file, /** @type {unknown} */ value) {
  writeFileAtomic(file, `${JSON.stringify(value, null, 2)}\n`);
}

/** @param {import('./paths.js').Layout} files @returns {Config} */
export function readConfig(files) {
  return readJson(files.config) ?? {};
}

/** @param {import('./paths.js').Layout} files @returns {InstallRecord} */
export function readInstall(files) {
  const record = readJson(files.install) ?? {};
  const strings = (/** @type {unknown} */ list) =>
    Array.isArray(list) ? list.filter((item) => typeof item === 'string') : [];
  return { ...record, chromiumIds: strings(record.chromiumIds), firefoxIds: strings(record.firefoxIds) };
}
