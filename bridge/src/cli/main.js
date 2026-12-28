import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, existsSync, readFileSync, readdirSync, renameSync, statSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENGINES, VERSION } from '../constants.js';
import { findFromTerminal, launchFor } from '../discovery.js';
import { CHROMIUM_ID, FIREFOX_ID } from '../origin.js';
import { currentSystem, dataDir, ensureDir, isDirectory, layout } from '../paths.js';
import { isInstalled, listFiles, readConfig, readInstall, readJson, removeFile, writeFileAtomic, writeJson } from '../store.js';
import { browsers, isRegistered, register, removeIfEmpty, systemReg, unregister } from './browsers.js';
import { launcher } from './launcher.js';
import { openBridge } from './probe.js';
import { createSay } from './text.js';

const PACKAGE_ROOT = fileURLToPath(new URL('../..', import.meta.url));

/** A mistake in the command line, already in the user's language. */
class UsageError extends Error {}

/**
 * @typedef {{
 *   sys: import('../paths.js').System,
 *   reg: import('./browsers.js').Reg,
 *   print: (line: string) => void,
 *   printError: (line: string) => void,
 *   color: boolean,
 *   uid: number | undefined
 * }} Terminal
 */

/** @returns {Terminal} */
function currentTerminal() {
  return {
    sys: currentSystem(),
    reg: systemReg,
    print: (line) => console.log(line),
    printError: (line) => console.error(line),
    color: Boolean(process.stdout.isTTY) && !process.env.NO_COLOR,
    uid: process.getuid?.()
  };
}

/** @param {string[]} args @param {Partial<Terminal>} [overrides] @returns {Promise<number>} Exit code. */
export async function runCli(args, overrides = {}) {
  const terminal = { ...currentTerminal(), ...overrides };
  const say = createSay(terminal.sys.env);
  const commands = new Commands(terminal, say);
  try {
    const [command, ...rest] = args;
    if (rest.includes('--help') || rest.includes('-h')) return commands.help();
    switch (command) {
      case undefined:
      case 'help':
      case '--help':
      case '-h':
        return commands.help();
      case '--version':
      case '-v':
        terminal.print(VERSION);
        return 0;
      case 'install':
        return await commands.install(rest);
      case 'uninstall':
        return await commands.uninstall(rest);
      case 'status':
      case 'doctor':
        return await commands.doctor(rest);
      case 'config':
        return commands.config(rest);
      default:
        throw new UsageError(say('unknownCommand', { command }));
    }
  } catch (error) {
    terminal.printError(error instanceof Error ? error.message : String(error));
    return error instanceof UsageError ? 2 : 1;
  }
}

class Commands {
  /** @param {Terminal} terminal @param {import('./text.js').Say} say */
  constructor(terminal, say) {
    this.terminal = terminal;
    this.sys = terminal.sys;
    this.say = say;
    this.print = terminal.print;
    this.files = layout(dataDir(terminal.sys));
    this.registry = { manifests: this.files.manifests, reg: terminal.reg };
  }

  help() {
    this.print(this.say('help', { version: VERSION }));
    return 0;
  }

  /** @param {string[]} args */
  async install(args) {
    const { say, sys, files } = this;
    const wanted = this.#readIds(args);
    // sudo would put everything into root's home, where no browser looks.
    if (this.terminal.uid === 0 && sys.env.SUDO_USER) throw new UsageError(say('noRoot'));
    if (Number(process.versions.node.split('.')[0]) < 18) {
      throw new UsageError(say('badNode', { version: process.versions.node }));
    }

    const earlier = readInstall(files);
    const chromiumIds = [...new Set([...earlier.chromiumIds, ...wanted.chromium])];
    const firefoxIds = [...new Set([...earlier.firefoxIds, ...wanted.firefox])];
    if (!chromiumIds.length && !firefoxIds.length) throw new UsageError(say('needId'));

    for (const dir of [files.root, files.host, files.work]) ensureDir(dir);
    this.#makePrivate(files.root);
    const hostDir = await this.#copyHost();
    const start = launcher(sys, hostDir, files.root);
    writeFileAtomic(start.file, start.content, 0o700);

    /** @type {import('../store.js').InstallRecord['found']} */
    const found = {};
    for (const { cli } of Object.values(ENGINES)) found[cli] = findFromTerminal(cli, sys);
    const record = { version: VERSION, chromiumIds, firefoxIds, hostDir, createdDirs: earlier.createdDirs ?? [], found };
    writeJson(files.install, record);
    await this.#removeOldHosts(hostDir);

    const done = [];
    let failed = false;
    for (const browser of browsers(sys)) {
      const ids = browser.family === 'chromium' ? chromiumIds : firefoxIds;
      if (!ids.length || !browser.detected) continue;
      try {
        const result = await register(browser, start.file, ids, this.registry);
        record.createdDirs.push(...(result.createdDirs ?? []));
        if (!result.foreign) {
          done.push(browser.name);
          continue;
        }
        this.print(this.#bad(say('skippedForeign', { file: result.foreign })));
      } catch (error) {
        this.#printFailure(browser.name, error);
      }
      failed = true;
    }
    writeJson(files.install, record);

    this.print(this.#good(say('installed')));
    if (done.length) this.print(`  ${say('installedFor', { browsers: done.join(', ') })}`);
    this.print(`  ${say('installedIn', { dir: files.root })}`);
    this.print(`\n${say('toolsFound')}`);
    for (const { cli, name, install } of Object.values(ENGINES)) {
      const where = found[cli];
      this.print(
        where
          ? this.#good(`${name}: ${say('found', { path: where })}`)
          : this.#none(`${name}: ${say('notFound', { command: install })}`)
      );
    }
    if (!Object.values(found).some(Boolean)) this.print(`\n${say('needOne')}`);
    if (sys.platform === 'linux') this.print(`\n${say('snapNote')}`);
    this.print(`\n${say('nextStep')}`);
    return failed ? 1 : 0;
  }

  /** @param {string[]} args */
  async uninstall(args) {
    if (args.length) throw new UsageError(this.say('unknownOption', { option: args[0] }));
    const { files, say } = this;
    const kept = [];
    let failed = false;
    const { createdDirs = [] } = readInstall(files);
    const start = launcher(this.sys, files.host, files.root).file;
    for (const browser of browsers(this.sys)) {
      try {
        const foreign = await unregister(browser, start, this.registry);
        if (foreign) kept.push(foreign);
      } catch (error) {
        failed = true;
        this.#printFailure(browser.name, error);
      }
    }
    // Someone may have pointed POLYGLOT_BRIDGE_HOME at a folder of their own.
    const installed = isInstalled(files);
    if (installed) {
      createdDirs.reverse().forEach(removeIfEmpty);
      await this.#removeData();
      if (existsSync(files.root)) kept.push(...readdirSync(files.root).map((name) => path.join(files.root, name)));
    }
    this.print(installed ? this.#good(say('uninstalled')) : say('nothingToRemove'));
    if (kept.length) this.print(`  ${say('keptFiles', { files: kept.join(', ') })}`);
    return failed ? 1 : 0;
  }

  /** Only what we made: files of the user's may be in the same folder. */
  async #removeData() {
    const { files } = this;
    const remove = (/** @type {string} */ item) => rm(item, { recursive: true, force: true, maxRetries: 3 });
    for (const dir of this.#hostDirs()) await remove(dir);
    for (const name of ['v1', 'v2']) await remove(path.join(files.opencode, name));
    const names = isDirectory(files.prompts) ? readdirSync(files.prompts) : [];
    const items = [
      ...names.filter((name) => /^[0-9a-f]{16}\.txt$/.test(name)).map((name) => path.join(files.prompts, name)),
      ...['chromium.json', 'firefox.json'].map((name) => path.join(files.manifests, name)),
      ...['bridge.log', 'bridge.log.1'].map((name) => path.join(files.logs, name)),
      ...['run-host.sh', 'run-host.cmd'].map((name) => path.join(files.root, name))
    ];
    const config = Object.keys(readJson(files.config) ?? { foreign: true });
    if (config.every((key) => Object.keys(SETTINGS).some((name) => name.split('.')[0] === key))) items.push(files.config);
    // The record goes last, so that an interrupted removal can be repeated.
    for (const item of [...items, files.install]) removeFile(item);
    for (const dir of [files.host, files.manifests, files.logs, files.work, files.prompts, files.opencode, files.root]) {
      removeIfEmpty(dir);
    }
  }

  /** Every version of the bridge in the data folder, half-copied ones included. */
  #hostDirs() {
    const { host } = this.files;
    if (!isDirectory(host)) return [];
    return readdirSync(host)
      .filter((name) => /^\d+\.\d+\.\d+[-.\w]*-[0-9a-f]{8}(?:\.\d+\.tmp)?$/.test(name))
      .map((name) => path.join(host, name));
  }

  /** @param {string} browser @param {unknown} error */
  #printFailure(browser, error) {
    const reason = error instanceof Error ? error.message : String(error);
    this.print(this.#bad(this.say('browserFailed', { browser, reason })));
  }

  /** Settings and the launcher decide what runs, so nobody else may write here. */
  #makePrivate(/** @type {string} */ dir) {
    if (this.sys.platform === 'win32' || (statSync(dir).mode & 0o077) === 0) return;
    chmodSync(dir, 0o700);
  }

  /** @param {string[]} args */
  async doctor(args) {
    if (args.length) throw new UsageError(this.say('unknownOption', { option: args[0] }));
    const { files, say, sys } = this;
    const install = readInstall(files);
    const ids = [...install.chromiumIds, ...install.firefoxIds];
    const start = path.join(files.root, sys.platform === 'win32' ? 'run-host.cmd' : 'run-host.sh');

    this.print(say('sectionBridge'));
    this.print(this.#good(say('node', { version: process.versions.node })));
    if (!ids.length || !existsSync(start)) {
      this.print(this.#bad(say('notInstalled')));
      return 1;
    }

    const caller = install.chromiumIds.length
      ? [`chrome-extension://${install.chromiumIds[0]}/`]
      : [path.join(files.root, 'manifest.json'), install.firefoxIds[0]];
    const bridge = openBridge(sys, start, caller);
    try {
      let healthy = true;
      try {
        const hello = await bridge.hello();
        this.print(this.#good(say('launcherOk', { version: hello.version })));
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        this.print(this.#bad(say('launcherBad', { reason })));
        return 1;
      }
      if (install.version !== VERSION) {
        this.print(this.#none(say('otherVersion', { installed: install.version ?? '?', current: VERSION })));
      }
      this.print(this.#good(say('allowed', { ids: ids.join(', ') })));

      this.print(`\n${say('sectionBrowsers')}`);
      for (const browser of browsers(sys)) {
        const allowed = browser.family === 'chromium' ? install.chromiumIds : install.firefoxIds;
        if (!allowed.length || !browser.detected) continue;
        const ok = await isRegistered(browser, start, allowed, this.registry);
        healthy &&= ok;
        this.print(ok ? this.#good(say('registered', { browser: browser.name })) : this.#bad(say('broken', { browser: browser.name })));
      }

      this.print(`\n${say('sectionTools')}`);
      const statuses = await Promise.all(
        Object.keys(ENGINES).map((engine) => bridge.ask({ type: 'status', engine, refresh: true }).then((reply) => reply.status))
      );
      Object.values(ENGINES).forEach((info, index) => this.#printTool(info, statuses[index]));
      const ready = statuses.some((status) => status.state === 'ready');

      if (!ready) this.print(`\n${say('noTool')}`);
      else if (healthy) this.print(`\n${say('allGood')}`);
      return ready && healthy ? 0 : 1;
    } finally {
      await bridge.close();
    }
  }

  /** @param {typeof ENGINES['claude-cli']} info @param {import('../engines/engine.js').EngineStatus} status */
  #printTool(info, status) {
    const { say } = this;
    const lines = {
      ready: () => this.#good(`${title}: ${say('stateReady')}${status.account ? ` (${status.account})` : ''}`),
      'not-installed': () => this.#none(`${title}: ${say('stateMissing', { command: info.install })}`),
      'signed-out': () => this.#bad(`${title}: ${say('stateSignedOut', { command: info.login })}`),
      outdated: () => this.#bad(`${title}: ${say('stateOutdated', { command: info.update })}`),
      error: () => this.#bad(`${title}: ${say('stateError', { reason: status.detail ?? '?' })}`)
    };
    const title = [info.name, status.version].filter(Boolean).join(' ');
    this.print(lines[status.state]());
    if (status.path) this.print(`      ${status.path}`);
  }

  /** @param {string[]} args */
  config(args) {
    const { say, files, sys } = this;
    const [action, key, value, ...rest] = args;
    const current = /** @type {Record<string, any>} */ (readConfig(files));
    const keys = Object.keys(SETTINGS);

    if (action === undefined || action === 'get' || action === 'list') {
      const lines = keys.map((name) => [name, getSetting(current, name)]).filter(([, set]) => set);
      this.print(lines.length ? lines.map(([name, set]) => `${name} = ${set}`).join('\n') : say('configEmpty'));
      return 0;
    }
    if ((action !== 'set' && action !== 'unset') || rest.length || !Object.hasOwn(SETTINGS, key ?? '')) {
      throw new UsageError(say('configKeys', { keys: keys.join(', ') }));
    }
    if (action === 'unset') {
      setSetting(current, key, undefined);
      writeJson(files.config, current);
      this.print(this.#good(say('configUnset', { key })));
    } else {
      if (!value) throw new UsageError(say('needValue', { option: key }));
      const saved = SETTINGS[key] === 'proxy' ? value : path.resolve(value);
      if (SETTINGS[key] === 'program' && !launchFor(saved, sys)) throw new UsageError(say('badPath', { path: saved }));
      if (SETTINGS[key] === 'folder' && !isDirectory(saved)) throw new UsageError(say('badDir', { path: saved }));
      if (SETTINGS[key] === 'proxy' && !/^(?:https?|socks5h?):\/\/[^\s/]+\/?$/.test(saved)) throw new UsageError(say('badProxy'));
      setSetting(current, key, saved);
      writeJson(files.config, current);
      this.print(this.#good(say('configSaved', { key, value: saved })));
    }
    this.print(say('configRestart'));
    return 0;
  }

  /** @param {string[]} args */
  #readIds(args) {
    /** @type {{ chromium: string[], firefox: string[] }} */
    const ids = { chromium: [], firefox: [] };
    for (let i = 0; i < args.length; i++) {
      const [option, inline] = args[i].split(/=(.*)/s);
      if (option !== '--extension-id' && option !== '--firefox-id') {
        throw new UsageError(this.say('unknownOption', { option }));
      }
      const id = (inline ?? args[++i] ?? '').trim();
      if (!id) throw new UsageError(this.say('needValue', { option }));
      if (option === '--extension-id') {
        if (!CHROMIUM_ID.test(id)) throw new UsageError(this.say('badChromiumId', { id }));
        ids.chromium.push(id);
      } else {
        if (!FIREFOX_ID.test(id)) throw new UsageError(this.say('badFirefoxId', { id }));
        ids.firefox.push(id);
      }
    }
    return ids;
  }

  /**
   * Copy our own code to a place that outlives the npx cache. The folder name
   * includes a hash of the content, so installing the same thing twice changes
   * nothing and a running host is never edited in place.
   */
  async #copyHost() {
    const names = ['package.json', ...listFiles(path.join(PACKAGE_ROOT, 'src')).map((name) => path.join('src', name))];
    const hash = createHash('sha256');
    for (const name of names) hash.update(name).update(readFileSync(path.join(PACKAGE_ROOT, name)));
    const target = path.join(this.files.host, `${VERSION}-${hash.digest('hex').slice(0, 8)}`);
    if (names.every((name) => existsSync(path.join(target, name)))) return target;

    const staging = `${target}.${process.pid}.tmp`;
    for (const name of names) {
      const file = path.join(staging, name);
      ensureDir(path.dirname(file));
      copyFileSync(path.join(PACKAGE_ROOT, name), file);
    }
    await rm(target, { recursive: true, force: true, maxRetries: 3 });
    renameSync(staging, target);
    return target;
  }

  /**
   * The browser may still be connected to the version before this one, which
   * needs its files, so that one stays until the next update.
   *
   * @param {string} current
   */
  async #removeOldHosts(current) {
    const others = this.#hostDirs()
      .filter((dir) => dir !== current)
      .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
    const previous = others.find((dir) => !dir.endsWith('.tmp'));
    for (const dir of others) {
      if (dir !== previous) await rm(dir, { recursive: true, force: true, maxRetries: 3 });
    }
  }

  #good(/** @type {string} */ text) {
    return `  ${this.#paint('32', '✓')} ${text}`;
  }

  #bad(/** @type {string} */ text) {
    return `  ${this.#paint('31', '✗')} ${text}`;
  }

  #none(/** @type {string} */ text) {
    return `  ${this.#paint('33', '–')} ${text}`;
  }

  #paint(/** @type {string} */ code, /** @type {string} */ text) {
    return this.terminal.color ? `\u001b[${code}m${text}\u001b[0m` : text;
  }
}

/** @type {Record<string, 'program' | 'folder' | 'proxy'>} */
const SETTINGS = {
  'claude.path': 'program',
  'codex.path': 'program',
  'opencode.path': 'program',
  'claude.home': 'folder',
  'codex.home': 'folder',
  proxy: 'proxy'
};

/** @param {Record<string, any>} config @param {string} key @returns {string | undefined} */
function getSetting(config, key) {
  const [group, name] = key.split('.');
  return name ? config[group]?.[name] : config[group];
}

/** @param {Record<string, any>} config @param {string} key @param {string | undefined} value */
function setSetting(config, key, value) {
  const [group, name] = key.split('.');
  if (name) config[group] = { ...config[group], [name]: value };
  else config[group] = value;
}
