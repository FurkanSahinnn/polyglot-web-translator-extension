import { readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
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
 *   createdDirs?: string[],
 *   found?: Partial<Record<import('./constants.js').CliName, string>>
 * }} InstallRecord `createdDirs` are browser folders that did not exist before. `found` holds where each CLI was when installing from a terminal, whose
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
    removeFile(temporary);
    throw error;
  }
}

/** Delete a file if it is there. (`rmSync` has trouble with names like "Şahin" on some Windows versions.) */
export function removeFile(/** @type {string} */ file) {
  try {
    unlinkSync(file);
  } catch (error) {
    if (/** @type {NodeJS.ErrnoException} */ (error).code !== 'ENOENT') throw error;
  }
}

/** @param {string} dir @returns {string[]} Every file below it, relative and in a fixed order. */
export function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .flatMap((entry) =>
      entry.isDirectory()
        ? listFiles(path.join(dir, entry.name)).map((name) => path.join(entry.name, name))
        : [entry.name]
    );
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
  return {
    ...record,
    chromiumIds: strings(record.chromiumIds),
    firefoxIds: strings(record.firefoxIds),
    createdDirs: strings(record.createdDirs)
  };
}

/** Whether the folder is ours, and not one that merely has files of the same names. */
export function isInstalled(/** @type {import('./paths.js').Layout} */ files) {
  const record = readJson(files.install);
  return Array.isArray(record?.chromiumIds) && Array.isArray(record?.firefoxIds);
}
