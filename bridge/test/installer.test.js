import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { launcher } from '../src/cli/launcher.js';
import { runCli } from '../src/cli/main.js';
import { createSay, tables } from '../src/cli/text.js';
import { listFiles } from '../src/store.js';
import { fakeCli, tempDir } from '../test-support/harness.js';

const ID = 'abcdefghijklmnopabcdefghijklmnop';
const OTHER = 'ponmlkjihgfedcbaponmlkjihgfedcba';
const ADDON = 'polyglot@example.com';
const HOST = 'com.polyglot.bridge';
const unix = process.platform !== 'win32';

/** Just enough of reg.exe. */
function fakeRegistry() {
  /** @type {Map<string, string>} */
  const values = new Map();
  /** @type {import('../src/cli/browsers.js').Reg} */
  const reg = async ([verb, key, ...rest]) => {
    if (verb === 'add') values.set(key, rest[rest.indexOf('/d') + 1]);
    else if (!values.has(key)) return { code: 1, stdout: '' };
    else if (verb === 'delete') values.delete(key);
    // As a Turkish Windows prints it: another label, and letters lost to the code page.
    const value = values.get(key)?.replace(/[^\x20-\x7e]/g, '\ufffd');
    return { code: 0, stdout: `\r\n${key}\r\n    (Varsay\ufffdlan)    REG_SZ    ${value}\r\n\r\n` };
  };
  return { values, reg };
}

/** A user's computer in a temporary folder. @param {import('node:test').TestContext} t */
function computer(t, platform = 'linux', env = {}) {
  const home = path.join(tempDir(t), 'Şahin Işık');
  mkdirSync(home);
  const registry = fakeRegistry();
  /** @type {string[]} */
  const output = [];
  const sys = {
    platform,
    home,
    execPath: process.execPath,
    /** @type {Record<string, string | undefined>} */
    env: { LANG: 'en_US.UTF-8', PATH: '', LOCALAPPDATA: path.join(home, 'AppData', 'Local'), ...env }
  };
  const run = async (/** @type {string[]} */ ...args) => {
    output.length = 0;
    const print = (/** @type {string} */ line) => output.push(line);
    const code = await runCli(args, { sys, reg: registry.reg, print, printError: print, color: false, uid: 1000 });
    return { code, text: output.join('\n') };
  };
  const data = platform === 'win32' ? path.join(home, 'AppData', 'Local', 'PolyglotBridge') : path.join(home, '.polyglot-bridge');
  const read = (/** @type {string} */ file) => JSON.parse(readFileSync(path.join(home, file), 'utf8'));
  return { home, data, sys, run, read, registry: registry.values };
}

test('linux: installs for the browsers that are there', async (t) => {
  const { home, data, run, read } = computer(t);
  mkdirSync(path.join(home, '.config', 'vivaldi'), { recursive: true });
  const { code } = await run('install', '--extension-id', ID, `--firefox-id=${ADDON}`);
  assert.equal(code, 0);

  const start = path.join(data, 'run-host.sh');
  assert.deepEqual(read(`.config/google-chrome/NativeMessagingHosts/${HOST}.json`), {
    name: HOST,
    description: 'Polyglot: translate with the AI tools on this computer',
    path: start,
    type: 'stdio',
    allowed_origins: [`chrome-extension://${ID}/`]
  });
  assert.ok(existsSync(path.join(home, `.config/vivaldi/NativeMessagingHosts/${HOST}.json`)));
  assert.equal(existsSync(path.join(home, '.config/microsoft-edge')), false, 'does not invent browsers');
  assert.deepEqual(read(`.mozilla/native-messaging-hosts/${HOST}.json`).allowed_extensions, [ADDON]);
  if (unix) assert.equal(statSync(start).mode & 0o777, 0o700);
});

test('mac: uses the folders in Library', async (t) => {
  const { home, run, read } = computer(t, 'darwin');
  const support = 'Library/Application Support';
  mkdirSync(path.join(home, support, 'Microsoft Edge'), { recursive: true });
  assert.equal((await run('install', '--extension-id', ID)).code, 0);
  for (const dir of ['Google/Chrome', 'Microsoft Edge']) {
    assert.equal(read(`${support}/${dir}/NativeMessagingHosts/${HOST}.json`).name, HOST);
  }
  assert.equal(existsSync(path.join(home, support, 'Mozilla')), false, 'no Firefox id was given');
});

test('windows: registers through the user registry', async (t) => {
  const { data, run, registry } = computer(t, 'win32');
  assert.equal((await run('install', '--extension-id', ID, '--firefox-id', ADDON)).code, 0);
  assert.equal(registry.size, 6);
  const chrome = registry.get(`HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts\\${HOST}`) ?? '';
  assert.equal(chrome, path.join(data, 'manifests', 'chromium.json'));
  assert.equal(JSON.parse(readFileSync(chrome, 'utf8')).path, path.join(data, 'run-host.cmd'));
  assert.ok(registry.has(`HKCU\\Software\\BraveSoftware\\Brave-Browser\\NativeMessagingHosts\\${HOST}`));

  assert.equal((await run('uninstall')).code, 0);
  assert.equal(registry.size, 0);
  assert.equal(existsSync(data), false);
});

test('installing again keeps earlier ids and changes nothing else', async (t) => {
  const { data, run, read } = computer(t);
  await run('install', '--extension-id', ID);
  await run('install', '--extension-id', OTHER);
  assert.deepEqual(read(`.config/google-chrome/NativeMessagingHosts/${HOST}.json`).allowed_origins, [
    `chrome-extension://${ID}/`,
    `chrome-extension://${OTHER}/`
  ]);
  const before = readFileSync(path.join(data, 'install.json'), 'utf8');
  assert.equal((await run('install')).code, 0, 'an update needs no id');
  assert.equal(readFileSync(path.join(data, 'install.json'), 'utf8'), before);
  assert.equal(readdirSync(path.join(data, 'host')).length, 1);
});

test('an update keeps the version a browser may still be running, and only that', async (t) => {
  const { data, run } = computer(t);
  await run('install', '--extension-id', ID);
  const host = path.join(data, 'host');
  const [current] = readdirSync(host);
  ['1.0.0-00000001', '1.1.0-00000002', '1.2.0-00000003.42.tmp'].forEach((name, index) => {
    mkdirSync(path.join(host, name));
    utimesSync(path.join(host, name), 1000 + index, 1000 + index);
  });
  await run('install');
  assert.deepEqual(readdirSync(host).sort(), ['1.1.0-00000002', current]);
});

test('a half-copied version is completed', async (t) => {
  const { data, run } = computer(t);
  await run('install', '--extension-id', ID);
  const main = path.join(data, 'host', readdirSync(path.join(data, 'host'))[0], 'src', 'main.js');
  rmSync(main);
  await run('install');
  assert.ok(existsSync(main));
});

test('one browser that cannot be changed does not stop the others', { skip: !unix }, async (t) => {
  const { home, data, run } = computer(t);
  const config = path.join(home, '.config');
  mkdirSync(path.join(config, 'google-chrome'), { recursive: true });
  writeFileSync(path.join(config, 'google-chrome', 'NativeMessagingHosts'), 'a file');
  mkdirSync(path.join(config, 'chromium'));
  symlinkSync('/nowhere/at/all', path.join(config, 'chromium', 'NativeMessagingHosts'));
  mkdirSync(path.join(config, 'vivaldi'));
  mkdirSync(path.join(home, 'elsewhere'));
  symlinkSync(path.join(home, 'elsewhere'), path.join(config, 'vivaldi', 'NativeMessagingHosts'));

  const installed = await run('install', '--extension-id', ID, '--firefox-id', ADDON);
  assert.equal(installed.code, 1);
  assert.match(installed.text, /Chrome, Brave: could not be changed/);
  assert.match(installed.text, /Chromium: could not be changed/);
  assert.match(installed.text, /Registered for: Vivaldi, Firefox/);
  assert.ok(existsSync(path.join(home, 'elsewhere', `${HOST}.json`)));

  assert.equal((await run('uninstall')).code, 0);
  assert.deepEqual(readdirSync(path.join(home, 'elsewhere')), []);
  assert.equal(existsSync(data), false);
});

test('uninstall touches nothing in a folder the bridge was never installed in', async (t) => {
  const { home, sys, run } = computer(t);
  await run('install', '--extension-id', ID);
  const project = path.join(home, 'project');
  sys.env.POLYGLOT_BRIDGE_HOME = project;
  for (const name of ['work', 'logs', 'host']) {
    mkdirSync(path.join(project, name), { recursive: true });
    writeFileSync(path.join(project, name, 'mine.txt'), 'mine');
  }
  writeFileSync(path.join(project, 'config.json'), '{"mine":true}');
  const before = listFiles(project);
  assert.match((await run('uninstall')).text, /was not installed/);
  assert.deepEqual(listFiles(project), before);
  assert.ok(existsSync(path.join(home, '.config/google-chrome/NativeMessagingHosts', `${HOST}.json`)), 'the real installation stays');

  await run('install', '--extension-id', ID);
  await run('uninstall');
  assert.deepEqual(listFiles(project), before, 'nor after installing into it');
});

test('uninstall removes the folders install made, but no others', async (t) => {
  const { home, run } = computer(t);
  await run('install', '--extension-id', ID, '--firefox-id', ADDON);
  await run('install');
  await run('uninstall');
  assert.deepEqual(readdirSync(home), []);

  mkdirSync(path.join(home, '.config', 'google-chrome'), { recursive: true });
  await run('install', '--extension-id', ID);
  await run('uninstall');
  assert.deepEqual(readdirSync(path.join(home, '.config')), ['google-chrome']);
});

test('others cannot write into the data folder', { skip: !unix }, async (t) => {
  const { data, run } = computer(t);
  mkdirSync(data);
  chmodSync(data, 0o777);
  await run('install', '--extension-id', ID);
  assert.equal(statSync(data).mode & 0o777, 0o700);
});

test('files of other programs are left alone', async (t) => {
  const { home, data, run } = computer(t);
  const dir = path.join(home, '.config/google-chrome/NativeMessagingHosts');
  mkdirSync(dir, { recursive: true });
  const foreign = JSON.stringify({ name: HOST, path: '/opt/other/host' });
  writeFileSync(path.join(dir, `${HOST}.json`), foreign);
  writeFileSync(path.join(dir, 'com.other.json'), '{}');
  assert.match((await run('install', '--extension-id', ID)).text, /belongs to another program/);
  writeFileSync(path.join(data, 'notes.txt'), 'mine');
  assert.match((await run('uninstall')).text, /notes\.txt/);
  assert.equal(readFileSync(path.join(dir, `${HOST}.json`), 'utf8'), foreign);
  assert.deepEqual(readdirSync(dir).sort(), ['com.other.json', `${HOST}.json`]);
  assert.deepEqual(readdirSync(data), ['notes.txt']);
});

test('uninstall leaves nothing behind and can be repeated', async (t) => {
  const { home, run } = computer(t);
  await run('install', '--extension-id', ID, '--firefox-id', ADDON);
  await run('config', 'set', 'proxy', 'http://127.0.0.1:8080');
  assert.match((await run('uninstall')).text, /has been removed/);
  assert.deepEqual(listFiles(home), []);
  assert.match((await run('uninstall')).text, /was not installed/);
});

test('mistakes are explained and change nothing', async (t) => {
  const { home, run } = computer(t);
  for (const args of [
    ['install'],
    ['install', '--extension-id'],
    ['install', '--extension-id', 'too-short'],
    ['install', '--extension-id', ID.toUpperCase()],
    ['install', '--extension-id', `${ID}" & calc "`],
    ['install', '--firefox-id', 'no-at-sign'],
    ['install', '--force'],
    ['config', 'set', 'claude.args', 'x'],
    ['config', 'set', '__proto__.x', 'x'],
    ['config', 'set', 'claude.path', '/no/such/program'],
    ['config', 'set', 'proxy', 'not a url'],
    ['uninstall', 'please'],
    ['frobnicate']
  ]) {
    assert.equal((await run(...args)).code, 2, args.join(' '));
  }
  assert.deepEqual(listFiles(home), []);
});

test('sudo is refused, a real root user is not', async (t) => {
  const { sys, run } = computer(t);
  sys.env.SUDO_USER = 'someone';
  const root = { sys, uid: 0, print: () => {}, printError: () => {}, color: false };
  assert.equal(await runCli(['install', '--extension-id', ID], root), 2);
  delete sys.env.SUDO_USER;
  assert.equal(await runCli(['install', '--extension-id', ID], root), 0);
  assert.equal((await run('uninstall')).code, 0);
});

test('settings can be set, listed and unset', async (t) => {
  const { data, run } = computer(t);
  const file = fakeCli('claude');
  assert.equal((await run('config', 'set', 'claude.path', file)).code, 0);
  assert.equal((await run('config')).text, `claude.path = ${file}`);
  assert.equal(JSON.parse(readFileSync(path.join(data, 'config.json'), 'utf8')).claude.path, file);
  await run('config', 'unset', 'claude.path');
  assert.equal((await run('config')).text, 'Everything is automatic.');
});

test('doctor starts the installed bridge and checks everything', async (t) => {
  const { data, home, sys, run } = computer(t, process.platform, { ...process.env, LC_ALL: 'en_US.UTF-8' });
  sys.env.LOCALAPPDATA = path.join(home, 'AppData', 'Local');
  sys.env.HOME = sys.env.USERPROFILE = home;
  delete sys.env.XDG_CONFIG_HOME;
  assert.match((await run('doctor')).text, /Not installed/);

  await run('install', '--extension-id', ID);
  for (const cli of ['claude', 'codex', 'opencode']) await run('config', 'set', `${cli}.path`, fakeCli(cli));
  const good = await run('doctor');
  assert.equal(good.code, 0, good.text);
  assert.match(good.text, /Starts and answers/);
  assert.match(good.text, /Claude Code 2\.1\.358: ready \(Max\)/);

  sys.env.FAKE_MODE = 'signed-out';
  const signedOut = await run('status');
  assert.equal(signedOut.code, 1);
  assert.match(signedOut.text, /Codex 0\.180\.0: not signed in\. Run: codex login/);

  const main = path.join(data, 'host', readdirSync(path.join(data, 'host'))[0], 'src', 'main.js');
  writeFileSync(main, 'throw new Error("broken")');
  const broken = await run('doctor');
  assert.equal(broken.code, 1);
  assert.match(broken.text, /Does not start/);
});

test('the launcher finds another Node when its own is gone', { skip: !unix }, async (t) => {
  const { data, home, sys, run } = computer(t, process.platform, { HOME: undefined });
  sys.env.HOME = home;
  await run('install', '--extension-id', ID);
  const file = path.join(data, 'run-host.sh');
  writeFileSync(file, readFileSync(file, 'utf8').replace(`'${process.execPath}'`, "'/gone/node'"));
  chmodSync(file, 0o700);
  mkdirSync(path.join(home, '.volta', 'bin'), { recursive: true });
  symlinkSync(process.execPath, path.join(home, '.volta', 'bin', 'node'));
  assert.match((await run('doctor')).text, /Starts and answers/);
});

test('the launcher does not depend on the folder fnm makes for a terminal', { skip: !unix }, (t) => {
  const home = tempDir(t);
  mkdirSync(path.join(home, 'fnm', 'v22'), { recursive: true });
  mkdirSync(path.join(home, 'fnm_multishells'));
  writeFileSync(path.join(home, 'fnm', 'v22', 'node'), '');
  symlinkSync(path.join(home, 'fnm', 'v22'), path.join(home, 'fnm_multishells', '1'));
  const sys = { platform: 'linux', home, env: {}, execPath: path.join(home, 'fnm_multishells', '1', 'node') };
  const { content } = launcher(sys, '/data/host/2-x', '/data');
  assert.ok(content.includes(`'${realpathSync(sys.execPath)}'`));
  assert.doesNotMatch(content, /multishells/);
});

test('the windows launcher copes with difficult names', () => {
  const windows = (/** @type {string} */ execPath) =>
    launcher({ platform: 'win32', home: '', execPath, env: { LOCALAPPDATA: 'C:\\Users\\Şahin\\AppData\\Local' } }, '/data/host/2-x', '/data').content;
  const own = windows('C:\\Users\\Şahin\\AppData\\Local\\fnm\\node.exe');
  assert.match(own, /set "NODE=%LOCALAPPDATA%\\fnm\\node\.exe"\r\n/);
  assert.doesNotMatch(own, /chcp/);
  assert.match(own, /"%NODE%" "%~dp0host\\2-x\\src\\main\.js" %\*\r\n$/);
  const odd = windows('D:\\ışık 100%\\node.exe');
  assert.match(odd, /chcp\.com 65001/);
  assert.match(odd, /100%%\\node\.exe/);
});

test('speaks Turkish to Turkish users', async (t) => {
  const { run } = computer(t, 'linux', { LANG: 'tr_TR.UTF-8' });
  assert.match((await run('install', '--extension-id', ID)).text, /Köprü kuruldu/);
  assert.equal(createSay({}, 'tr-TR')('stateReady'), 'hazır');
  assert.equal(createSay({ LANG: 'C.UTF-8' }, 'en-US')('stateReady'), 'ready');
  const names = (/** @type {string} */ text) => (text.match(/\{\w+\}/g) ?? []).sort();
  for (const [key, text] of Object.entries(tables.en)) {
    assert.deepEqual(names(tables.tr[/** @type {keyof typeof tables.en} */ (key)]), names(text), key);
  }
});
