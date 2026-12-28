/**
 * Installs the bridge for real, starts it like a browser does, and removes it.
 *
 * The bridge's own tests describe other systems to the code; this runs it on
 * one: the launcher file, the registry and the way processes are stopped. The
 * AI tools are stand-ins, laid out the way npm installs a global command.
 */

import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { openBridge } from '../bridge/src/cli/probe.js';
import { VERSION } from '../bridge/src/constants.js';
import { dataDir } from '../bridge/src/paths.js';

const windows = process.platform === 'win32';
if (windows && !process.env.CI) {
  // Everything else goes into a temporary folder, but the registry has no copy.
  console.error('On Windows this would replace the bridge you have installed. It only runs in CI.');
  process.exit(1);
}

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const EXTENSION_ID = 'abcdefghijklmnopabcdefghijklmnop';
const FIREFOX_ID = 'smoke-test@example.com';
const REGISTRY_KEY = 'HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts\\com.polyglot.bridge';

// A user name as awkward as real ones get.
const home = path.join(realpathSync.native(mkdtempSync(path.join(tmpdir(), 'polyglot-'))), 'Ayşe Şahin');
const bin = path.join(home, 'npm');
mkdirSync(bin, { recursive: true });
const env = {
  ...process.env,
  HOME: home,
  USERPROFILE: home,
  APPDATA: path.join(home, 'AppData', 'Roaming'),
  LOCALAPPDATA: path.join(home, 'AppData', 'Local'),
  PATH: `${bin}${path.delimiter}${process.env.PATH ?? process.env.Path}`
};
if (windows) delete env.Path;
delete env.XDG_CONFIG_HOME;
delete env.POLYGLOT_BRIDGE_HOME;

const sys = { platform: process.platform, env, home, execPath: process.execPath };
const data = dataDir(sys);
const launcher = path.join(data, windows ? 'run-host.cmd' : 'run-host.sh');

for (const tool of ['claude', 'codex', 'opencode']) installTool(tool);

try {
  run('install', '--extension-id', EXTENSION_ID, '--firefox-id', FIREFOX_ID);
  check(existsSync(launcher), 'the launcher was written');
  if (windows) check(registered(), 'the registry has an entry for Chrome');

  run('doctor');

  await withBridge([`chrome-extension://${EXTENSION_ID}/`], async (bridge) => {
    const hello = await bridge.hello();
    check(hello.version === VERSION, `the launcher answers Chrome with version ${hello.version}`);
  });
  await withBridge([path.join(data, 'manifest.json'), FIREFOX_ID], async (bridge) => {
    check((await bridge.hello()).version === VERSION, 'the launcher answers Firefox');
  });

  const request = { type: 'translate', engine: 'claude-cli', system: 'Translate.', user: 'Good morning' };
  let stubborn;
  await withBridge([`chrome-extension://${EXTENSION_ID}/`], async (bridge) => {
    await bridge.hello();
    check((await bridge.ask(request)).type === 'delta', 'a translation arrives');

    writeFileSync(path.join(home, 'claude.mode'), 'grandchild');
    bridge.ask(request).catch(() => {});
    stubborn = await until(() => calls('claude').find((call) => call.grandchild)?.grandchild);
    check(isRunning(stubborn), 'a tool that ignores requests to stop is running');
  });
  await until(() => !isRunning(stubborn));
  check(true, 'it was stopped, with its children, when the browser disconnected');

  run('uninstall');
  check(!existsSync(data), 'the program folder is gone');
  if (windows) check(!registered(), 'the registry entry is gone');
} finally {
  rmSync(path.dirname(home), { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}

function run(...args) {
  console.log(`\n$ polyglot-bridge ${args.join(' ')}`);
  execFileSync(process.execPath, [path.join(ROOT, 'bridge', 'bin', 'polyglot-bridge.js'), ...args], { env, stdio: 'inherit' });
}

function check(ok, what) {
  if (!ok) throw new Error(`Not true: ${what}`);
  console.log(`ok - ${what}`);
}

async function withBridge(callerArgs, use) {
  const bridge = openBridge(sys, launcher, callerArgs);
  try {
    await use(bridge);
  } finally {
    await bridge.close();
  }
}

function registered() {
  return spawnSync('reg.exe', ['query', REGISTRY_KEY, '/ve']).status === 0;
}

function isRunning(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function until(condition) {
  for (const end = Date.now() + 15_000; Date.now() < end; await sleep(50)) {
    const result = condition();
    if (result) return result;
  }
  throw new Error(`Never happened: ${condition}`);
}

/** What a stand-in wrote down about its runs. */
function calls(tool) {
  const file = path.join(home, `${tool}.log`);
  return existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)) : [];
}

function installTool(tool) {
  const script = path.join(bin, 'node_modules', tool, 'cli.js');
  const standIn = new URL(`../bridge/test-support/fake-${tool}.js`, import.meta.url);
  const mode = path.join(home, `${tool}.mode`);
  mkdirSync(path.dirname(script), { recursive: true });
  writeFileSync(mode, '');
  writeFileSync(
    script,
    `#!/usr/bin/env node
process.env.FAKE_MODE = require('node:fs').readFileSync(${JSON.stringify(mode)}, 'utf8');
process.env.FAKE_LOG = ${JSON.stringify(path.join(home, `${tool}.log`))};
process.env.FAKE_VERSION = '1.19.6';
import(${JSON.stringify(standIn.href)});
`
  );
  if (windows) {
    // The last line of what npm writes; the bridge reads the script's path from it.
    writeFileSync(path.join(bin, `${tool}.cmd`), `@ECHO off\r\n"node" "%~dp0\\node_modules\\${tool}\\cli.js" %*\r\n`);
  } else {
    chmodSync(script, 0o755);
    symlinkSync(script, path.join(bin, tool));
  }
}
