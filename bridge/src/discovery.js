import { accessSync, closeSync, constants, openSync, readFileSync, readSync, readdirSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import { BridgeError } from './errors.js';

/**
 * @typedef {import('./constants.js').CliName} CliName
 * @typedef {import('./paths.js').System} System
 * @typedef {{ path: string, command: string, prefix: string[] }} Cli How to start a CLI:
 *   `command` with `prefix` before its own arguments. `path` is what the user would recognise.
 */

/**
 * Find a CLI the way its user would, although a browser started from the
 * desktop has almost nothing in PATH.
 *
 * Order: the path set with `polyglot-bridge config`, where the installer saw it
 * in the user's terminal, the usual install locations, and PATH.
 *
 * @param {CliName} cli
 * @param {System} sys
 * @param {{ configured?: string, found?: string }} [known]
 * @returns {Cli | undefined}
 */
export function findCli(cli, sys, known = {}) {
  if (known.configured) {
    const launch = launchFor(known.configured, sys);
    if (!launch) {
      throw new BridgeError(
        'cli-missing',
        `The configured path for ${cli} does not lead to a program: ${known.configured}`
      );
    }
    return launch;
  }
  return firstOf([...(known.found ? [known.found] : []), ...knownPaths(cli, sys), ...searchPath(cli, sys)], sys);
}

/**
 * Find a CLI from a terminal, where PATH says which copy the user means.
 *
 * @param {CliName} cli @param {System} sys
 * @returns {string | undefined} A path that will still be there later.
 */
export function findFromTerminal(cli, sys) {
  const file = firstOf([...searchPath(cli, sys), ...knownPaths(cli, sys)], sys)?.path;
  // fnm makes a folder of links for each terminal and deletes it afterwards.
  if (!file || !/[\\/]fnm_multishells[\\/]/.test(file)) return file;
  return path.join(resolved(path.dirname(file)), path.basename(file));
}

/** @param {string[]} candidates @param {System} sys */
function firstOf(candidates, sys) {
  for (const candidate of candidates) {
    const launch = launchFor(candidate, sys);
    if (launch) return launch;
  }
  return undefined;
}

const fileNames = (/** @type {CliName} */ cli, /** @type {System} */ sys) =>
  sys.platform === 'win32' ? [`${cli}.exe`, `${cli}.cmd`] : [cli];

/** @param {CliName} cli @param {System} sys */
export function knownPaths(cli, sys) {
  const names = fileNames(cli, sys);
  const paths = [];
  for (const dir of [...ownDirs(cli, sys), ...commonDirs(sys)]) {
    for (const name of names) paths.push(path.join(dir, name));
  }
  if (cli === 'opencode' && sys.platform === 'win32' && sys.env.APPDATA) {
    // OpenCode Desktop brings one CLI per release, e.g. `cli\2.2.6-x64`.
    for (const dir of versionDirs(path.join(sys.env.APPDATA, 'ai.opencode.desktop', 'cli'))) {
      paths.push(path.join(dir, 'opencode-cli.exe'));
    }
  }
  return paths;
}

/** @param {CliName} cli @param {System} sys */
function searchPath(cli, sys) {
  return pathDirs(sys)
    // Holds app aliases: `claude.exe` there opens the desktop app.
    .filter((dir) => !/[\\/]WindowsApps[\\/]?$/i.test(dir))
    .flatMap((dir) => fileNames(cli, sys).map((name) => path.join(dir, name)));
}

/** Where each tool's own installer puts it. */
function ownDirs(/** @type {CliName} */ cli, /** @type {System} */ sys) {
  const dirs = [path.join(sys.home, '.local', 'bin')];
  if (cli === 'claude') dirs.push(path.join(sys.home, '.claude', 'local'));
  if (cli === 'opencode') dirs.push(path.join(sys.home, '.opencode', 'bin'));
  return dirs;
}

/** Folders of package managers and Node version managers. */
function commonDirs(/** @type {System} */ sys) {
  const { env, home } = sys;
  const at = (/** @type {string[]} */ ...parts) => path.join(home, ...parts);
  /** npm installs global commands next to the Node that ran it. */
  const nodeDir = path.dirname(sys.execPath);

  if (sys.platform === 'win32') {
    const roaming = env.APPDATA || at('AppData', 'Roaming');
    const local = env.LOCALAPPDATA || at('AppData', 'Local');
    return [
      env.npm_config_prefix,
      path.join(roaming, 'npm'),
      env.PNPM_HOME,
      path.join(local, 'pnpm'),
      path.join(local, 'Volta', 'bin'),
      at('.bun', 'bin'),
      nodeDir,
      env.NVM_SYMLINK,
      ...versionDirs(path.join(roaming, 'fnm', 'node-versions'), 'installation'),
      at('scoop', 'shims'),
      path.join(local, 'Microsoft', 'WinGet', 'Links'),
      env.ProgramData && path.join(env.ProgramData, 'chocolatey', 'bin'),
      env.ProgramFiles && path.join(env.ProgramFiles, 'nodejs')
    ].filter(isString);
  }

  const mac = sys.platform === 'darwin';
  return [
    env.npm_config_prefix && path.join(env.npm_config_prefix, 'bin'),
    nodeDir,
    at('.npm-global', 'bin'),
    at('.npm-packages', 'bin'),
    env.PNPM_HOME,
    mac ? at('Library', 'pnpm') : at('.local', 'share', 'pnpm'),
    at('.bun', 'bin'),
    at('.volta', 'bin'),
    ...versionDirs(path.join(env.NVM_DIR || at('.nvm'), 'versions', 'node'), 'bin'),
    ...versionDirs(
      mac ? at('Library', 'Application Support', 'fnm', 'node-versions') : at('.local', 'share', 'fnm', 'node-versions'),
      'installation',
      'bin'
    ),
    ...versionDirs(at('.fnm', 'node-versions'), 'installation', 'bin'),
    ...versionDirs(path.join(env.ASDF_DATA_DIR || at('.asdf'), 'installs', 'nodejs'), 'bin'),
    ...versionDirs(at('.local', 'share', 'mise', 'installs', 'node'), 'bin'),
    at('.local', 'share', 'mise', 'shims'),
    at('.yarn', 'bin'),
    '/opt/homebrew/bin',
    '/usr/local/bin',
    '/home/linuxbrew/.linuxbrew/bin',
    '/usr/bin',
    '/snap/bin'
  ].filter(isString);
}

/** @param {unknown} value @returns {value is string} */
const isString = (value) => typeof value === 'string' && value.length > 0;

export function pathDirs(/** @type {System} */ sys) {
  const value = sys.env.PATH ?? sys.env.Path ?? '';
  return value.split(sys.platform === 'win32' ? ';' : ':').filter((dir) => path.isAbsolute(dir));
}

/** Children of `dir` that start with a version, newest first. */
function versionDirs(/** @type {string} */ dir, /** @type {string[]} */ ...inner) {
  let names;
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  const key = (/** @type {string} */ name) => /^v?(\d+(?:\.\d+)*)/.exec(name)?.[1].split('.').map(Number);
  return names
    .map((name) => ({ name, version: key(name) }))
    .filter((item) => item.version !== undefined)
    .sort((a, b) => compareVersions(b.version ?? [], a.version ?? []))
    .map((item) => path.join(dir, item.name, ...inner));
}

/** @param {number[]} a @param {number[]} b */
export function compareVersions(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const difference = (a[i] ?? 0) - (b[i] ?? 0);
    if (difference) return difference;
  }
  return 0;
}

/**
 * How to start the program at `file`, or undefined when it is not one we can
 * start without a shell.
 *
 * @param {string} file @param {System} sys
 * @returns {Cli | undefined}
 */
export function launchFor(file, sys) {
  if (!isProgram(file, sys)) return undefined;
  if (sys.platform === 'win32' && /\.(?:cmd|bat)$/i.test(file)) {
    const target = shimTarget(file);
    const launch = target && launchFor(target, sys);
    return launch ? { ...launch, path: file } : undefined;
  }
  if (/\.ps1$/i.test(file)) return undefined;

  if (isNodeScript(file)) return { path: file, command: sys.execPath, prefix: [resolved(file)] };
  // An extensionless file on Windows is a shell script for other systems.
  if (sys.platform === 'win32' && !/\.exe$/i.test(file)) return undefined;
  // Not resolved: Volta and friends decide what to do from the name.
  return { path: file, command: file, prefix: [] };
}

/** @param {string} file @param {System} sys */
function isProgram(file, sys) {
  try {
    if (!path.isAbsolute(file) || !statSync(file).isFile()) return false;
    if (sys.platform !== 'win32' && !/\.[cm]?js$/i.test(file)) accessSync(file, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function resolved(/** @type {string} */ file) {
  try {
    return realpathSync(file);
  } catch {
    return file;
  }
}

function isNodeScript(/** @type {string} */ file) {
  if (/\.[cm]?js$/i.test(resolved(file))) return true;
  let handle;
  try {
    handle = openSync(file, 'r');
    const head = Buffer.alloc(128);
    const length = readSync(handle, head, 0, head.length, 0);
    return /^#![^\n]*\bnode\b/.test(head.toString('latin1', 0, length));
  } catch {
    return false;
  } finally {
    if (handle !== undefined) closeSync(handle);
  }
}

/**
 * The program a `.cmd` wrapper written by npm or pnpm would start. Running the
 * wrapper itself needs cmd.exe, which would interpret our arguments.
 */
function shimTarget(/** @type {string} */ file) {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    return undefined;
  }
  const dir = path.dirname(file);
  const targets = [...text.matchAll(/"%(?:~dp0|dp0%)\\?([^"%]+\.(?:exe|[cm]?js))"/gi)]
    .map((match) => path.join(dir, ...match[1].split(/[\\/]+/)))
    .filter((target) => !/[\\/]node\.exe$/i.test(target));
  return targets.pop();
}

/**
 * Environment for a CLI. Puts its own folder and Node's on PATH, because
 * wrappers look for `node` there, and drops what a parent session may have left.
 *
 * @param {System} sys @param {Cli} cli
 * @param {import('./store.js').Config} config
 * @param {Record<string, string | undefined>} [extra]
 */
export function childEnv(sys, cli, config, extra = {}) {
  /** @type {Record<string, string | undefined>} */
  const env = { ...sys.env };
  for (const name of Object.keys(env)) {
    // A browser started from inside a Claude Code session, or from an editor's terminal.
    if (name === 'CLAUDECODE' || name === 'CLAUDE_CODE_ENTRYPOINT' || /^(?:NODE_OPTIONS|ELECTRON_RUN_AS_NODE|npm_.*)$/i.test(name)) {
      delete env[name];
    }
  }
  const separator = sys.platform === 'win32' ? ';' : ':';
  const dirs = [path.dirname(cli.path), path.dirname(sys.execPath), ...pathDirs(sys)];
  if (sys.platform !== 'win32') dirs.push('/usr/local/bin', '/usr/bin', '/bin');
  delete env.Path;
  env.PATH = [...new Set(dirs)].join(separator);

  if (config.proxy) {
    env.HTTPS_PROXY = env.https_proxy = config.proxy;
    env.HTTP_PROXY = env.http_proxy = config.proxy;
    env.NO_PROXY = env.no_proxy = env.NO_PROXY || 'localhost,127.0.0.1,::1';
  }
  return { ...env, ...extra };
}
