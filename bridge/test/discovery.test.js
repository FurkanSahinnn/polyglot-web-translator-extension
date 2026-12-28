import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { childEnv, compareVersions, findCli, findFromTerminal, launchFor } from '../src/discovery.js';
import { tempDir } from '../test-support/harness.js';

const unix = process.platform !== 'win32';

/** @param {import('node:test').TestContext} t */
function machine(t, platform = 'linux') {
  const home = tempDir(t);
  const file = (/** @type {string} */ name, content = '#!/bin/sh\n') => {
    const full = path.join(home, name);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, content);
    chmodSync(full, 0o755);
    return full;
  };
  /** @type {import('../src/paths.js').System} */
  const sys = { platform, home, execPath: path.join(home, 'node-bin', unix ? 'node' : 'node.exe'), env: { PATH: '' } };
  return { home, file, sys };
}

test('looks where the installers put things, newest Node first', { skip: !unix }, (t) => {
  const { file, sys } = machine(t);
  const old = file('.nvm/versions/node/v9.0.0/bin/opencode');
  const recent = file('.nvm/versions/node/v22.1.0/bin/opencode');
  assert.equal(findCli('opencode', sys)?.path, recent);
  const bun = file('.bun/bin/opencode');
  assert.equal(findCli('opencode', sys)?.path, bun);
  const own = file('.opencode/bin/opencode');
  assert.equal(findCli('opencode', sys)?.path, own);
  assert.equal(findCli('opencode', sys, { found: old })?.path, old, 'the terminal knew better');
  assert.equal(findCli('opencode', sys, { found: path.join(sys.home, 'gone') })?.path, own);
  assert.equal(findCli('opencode', sys, { configured: recent, found: old })?.path, recent);
  assert.throws(() => findCli('opencode', sys, { configured: path.join(sys.home, 'gone') }), { code: 'cli-missing' });
});

test('takes PATH last in a browser and first in a terminal', { skip: !unix }, (t) => {
  const { file, sys } = machine(t);
  const usual = file('.local/bin/claude');
  const chosen = file('custom/claude');
  sys.env.PATH = `relative:${path.dirname(chosen)}`;
  assert.equal(findCli('claude', sys)?.path, usual);
  assert.equal(findFromTerminal('claude', sys), chosen);
});

test('remembers where fnm really is, not the link for one terminal', { skip: !unix }, (t) => {
  const { home, file, sys } = machine(t);
  const real = file('fnm/v22/bin/codex');
  mkdirSync(path.join(home, 'fnm_multishells'));
  symlinkSync(path.dirname(real), path.join(home, 'fnm_multishells', '123'));
  sys.env.PATH = path.join(home, 'fnm_multishells', '123');
  assert.equal(findFromTerminal('codex', sys), realpathSync(real));
});

test('node scripts run with our own Node, by their real path', (t) => {
  const { home, file, sys } = machine(t);
  const script = file('lib/cli.js', '#!/usr/bin/env node\n');
  assert.deepEqual(launchFor(script, sys), { path: script, command: sys.execPath, prefix: [script] });
  if (!unix) return;
  symlinkSync(script, path.join(home, 'codex'));
  assert.deepEqual(launchFor(path.join(home, 'codex'), sys)?.prefix, [script]);
});

test('files that cannot be started are passed over', { skip: !unix }, (t) => {
  const { home, file, sys } = machine(t);
  const plain = file('claude');
  chmodSync(plain, 0o644);
  assert.equal(launchFor(plain, sys), undefined);
  assert.equal(launchFor(home, sys), undefined);
  assert.equal(launchFor('claude', sys), undefined, 'relative');
});

test('windows: npm wrappers lead to the real program, never through cmd.exe', (t) => {
  const { file, sys } = machine(t, 'win32');
  const script = file('npm/node_modules/@openai/codex/bin/codex.js', '');
  const shim = file(
    'npm/codex.cmd',
    '@ECHO off\r\nIF EXIST "%dp0%\\node.exe" (\r\n  SET "_prog=%dp0%\\node.exe"\r\n)\r\n"%_prog%"  "%dp0%\\node_modules\\@openai\\codex\\bin\\codex.js" %*\r\n'
  );
  assert.deepEqual(launchFor(shim, sys), { path: shim, command: sys.execPath, prefix: [script] });

  const exe = file('npm/node_modules/claude/bin/claude.exe', 'MZ');
  const exeShim = file('npm/claude.cmd', '@ECHO off\r\n"%dp0%\\node_modules\\claude\\bin\\claude.exe"   %*\r\n');
  assert.deepEqual(launchFor(exeShim, sys), { path: exeShim, command: exe, prefix: [] });

  assert.equal(launchFor(file('odd.cmd', 'start calc'), sys), undefined);
  assert.equal(launchFor(file('script.ps1', ''), sys), undefined);
  assert.equal(launchFor(file('npm/opencode', '#!/bin/sh\n'), sys), undefined);

  sys.env.APPDATA = sys.home;
  assert.equal(findCli('codex', sys)?.path, shim);
});

test('children get a usable PATH and no trace of a parent session', () => {
  const sys = {
    platform: 'linux',
    home: '/home/u',
    execPath: '/opt/node/bin/node',
    env: { PATH: '/usr/bin', CLAUDECODE: '1', NODE_OPTIONS: '--inspect', npm_config_x: 'y', KEEP: 'me' }
  };
  const cli = { path: '/home/u/.local/bin/claude', command: 'x', prefix: [] };
  const env = childEnv(sys, cli, { proxy: 'http://proxy:1' }, { EXTRA: '1' });
  if (unix) assert.equal(env.PATH, '/home/u/.local/bin:/opt/node/bin:/usr/bin:/usr/local/bin:/bin');
  assert.deepEqual([env.CLAUDECODE, env.NODE_OPTIONS, env.npm_config_x, env.KEEP, env.EXTRA], [undefined, undefined, undefined, 'me', '1']);
  assert.deepEqual([env.HTTPS_PROXY, env.NO_PROXY], ['http://proxy:1', 'localhost,127.0.0.1,::1']);
});

test('versions compare by number', () => {
  assert.ok(compareVersions([22, 1], [9, 11, 1]) > 0);
  assert.equal(compareVersions([1, 2], [1, 2, 0]), 0);
});
