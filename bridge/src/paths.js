import { mkdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

/**
 * What the code needs to know about the machine. Passed in rather than read
 * from `process`, so tests can describe another one.
 *
 * @typedef {{
 *   platform: NodeJS.Platform | string,
 *   env: Record<string, string | undefined>,
 *   home: string,
 *   execPath: string
 * }} System
 */

/** @returns {System} */
export function currentSystem() {
  return {
    platform: process.platform,
    env: process.env,
    home: homedir(),
    execPath: process.execPath
  };
}

/** The per-user folder everything of ours lives in. */
export function dataDir(/** @type {System} */ sys) {
  if (sys.env.POLYGLOT_BRIDGE_HOME) return path.resolve(sys.env.POLYGLOT_BRIDGE_HOME);
  if (sys.platform === 'win32') {
    return path.join(sys.env.LOCALAPPDATA || path.join(sys.home, 'AppData', 'Local'), 'PolyglotBridge');
  }
  return path.join(sys.home, '.polyglot-bridge');
}

/** @param {string} root The data folder. */
export function layout(root) {
  return {
    root,
    config: path.join(root, 'config.json'),
    install: path.join(root, 'install.json'),
    /** Host code, one folder per version. */
    host: path.join(root, 'host'),
    manifests: path.join(root, 'manifests'),
    logs: path.join(root, 'logs'),
    /** Empty working folder for the CLIs, so no project file is in reach. */
    work: path.join(root, 'work'),
    /** System prompts OpenCode 2 reads from a file. */
    prompts: path.join(root, 'prompts'),
    /** Stands in for the user's OpenCode config folder and its AGENTS.md. */
    opencode: path.join(root, 'opencode')
  };
}

/** @typedef {ReturnType<typeof layout>} Layout */

export function ensureDir(/** @type {string} */ dir) {
  createDirs(dir);
  return dir;
}

/**
 * Create a folder and the ones above it, and tell which were missing.
 *
 * @param {string} dir @returns {string[]} Outermost first.
 */
export function createDirs(dir) {
  try {
    mkdirSync(dir, { mode: 0o700 });
    return [dir];
  } catch (error) {
    const { code } = /** @type {NodeJS.ErrnoException} */ (error);
    if (code === 'ENOENT' && path.dirname(dir) !== dir) {
      const parents = createDirs(path.dirname(dir));
      // Still missing although its parent is there: a link that leads nowhere.
      if (!parents.length) throw error;
      return [...parents, ...createDirs(dir)];
    }
    if (isDirectory(dir)) return [];
    throw error;
  }
}

/** @param {string} dir */
export function isDirectory(dir) {
  try {
    return statSync(dir).isDirectory();
  } catch {
    return false;
  }
}
