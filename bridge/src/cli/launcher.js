import { realpathSync } from 'node:fs';
import path from 'node:path';

/**
 * The file browsers start. It has to find Node on its own, because a browser
 * opened from the desktop does not have the user's PATH, and because the Node
 * that ran the installer may be gone after an upgrade.
 *
 * @param {import('../paths.js').System} sys
 * @param {string} hostDir Folder holding `src/main.js`, inside `root`.
 * @param {string} root
 */
export function launcher(sys, hostDir, root) {
  const main = path.join(path.relative(root, hostDir), 'src', 'main.js');
  sys = { ...sys, execPath: lastingPath(sys.execPath) };
  return sys.platform === 'win32'
    ? { file: path.join(root, 'run-host.cmd'), content: windowsLauncher(sys, main) }
    : { file: path.join(root, 'run-host.sh'), content: unixLauncher(sys, path.join(root, main), root) };
}

/** fnm starts Node through a folder of links that is gone when the terminal closes. */
function lastingPath(/** @type {string} */ file) {
  if (!/[\\/]fnm_multishells[\\/]/.test(file)) return file;
  try {
    return realpathSync(file);
  } catch {
    return file;
  }
}

const quote = (/** @type {string} */ text) => `'${text.replaceAll("'", `'\\''`)}'`;

/** @param {import('../paths.js').System} sys @param {string} main @param {string} root */
function unixLauncher(sys, main, root) {
  return `#!/bin/sh
# Written by polyglot-bridge. Started by the browser; do not edit.
export POLYGLOT_BRIDGE_HOME=${quote(root)}
main=${quote(main)}
node=${quote(sys.execPath)}
[ -x "$node" ] && exec "$node" "$main" "$@"
for node in \\
  /opt/homebrew/bin/node /usr/local/bin/node \\
  "$HOME"/.volta/bin/node \\
  "$HOME"/.nvm/versions/node/*/bin/node \\
  "$HOME"/.local/share/fnm/node-versions/*/installation/bin/node \\
  "$HOME/Library/Application Support/fnm/node-versions/"*/installation/bin/node \\
  "$HOME"/.asdf/installs/nodejs/*/bin/node \\
  "$HOME"/.local/share/mise/installs/node/*/bin/node \\
  /home/linuxbrew/.linuxbrew/bin/node /usr/bin/node
do
  if [ -x "$node" ] && "$node" -e 'process.exit(parseInt(process.versions.node) < 18 ? 1 : 0)' >/dev/null 2>&1; then
    exec "$node" "$main" "$@"
  fi
done
exec node "$main" "$@"
`;
}

/** @param {import('../paths.js').System} sys @param {string} main */
function windowsLauncher(sys, main) {
  const node = portable(sys, sys.execPath);
  // cmd.exe reads the file in the system's code page unless told otherwise.
  // eslint-disable-next-line no-control-regex
  const codePage = /[^\x00-\x7f]/.test(node) ? ['%SystemRoot%\\System32\\chcp.com 65001 >nul'] : [];
  return [
    '@echo off',
    'rem Written by polyglot-bridge. Started by the browser; do not edit.',
    'setlocal DisableDelayedExpansion',
    ...codePage,
    'set "POLYGLOT_BRIDGE_HOME=%~dp0."',
    `set "NODE=${node}"`,
    'if not exist "%NODE%" set "NODE=%ProgramFiles%\\nodejs\\node.exe"',
    'if not exist "%NODE%" set "NODE=%LOCALAPPDATA%\\Volta\\bin\\node.exe"',
    'if not exist "%NODE%" set "NODE=node.exe"',
    `"%NODE%" "%~dp0${main.replaceAll('/', '\\')}" %*`,
    ''
  ].join('\r\n');
}

/** Name a folder through its variable, which keeps a user name like "Şahin" out of the file. */
function portable(/** @type {import('../paths.js').System} */ sys, /** @type {string} */ file) {
  for (const name of ['LOCALAPPDATA', 'APPDATA', 'USERPROFILE', 'ProgramFiles']) {
    const dir = sys.env[name];
    if (dir && file.toLowerCase().startsWith(`${dir.toLowerCase()}\\`)) {
      return `%${name}%${file.slice(dir.length).replaceAll('%', '%%')}`;
    }
  }
  return file.replaceAll('%', '%%');
}
