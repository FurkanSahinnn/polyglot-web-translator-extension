import { statSync } from 'node:fs';
import { ENGINES } from '../constants.js';
import { childEnv, findCli } from '../discovery.js';
import { BridgeError, cleanDetail, toBridgeError } from '../errors.js';
import { ensureDir } from '../paths.js';
import { run } from '../process.js';

/**
 * @typedef {{
 *   sys: import('../paths.js').System,
 *   files: import('../paths.js').Layout,
 *   config: import('../store.js').Config,
 *   install: import('../store.js').InstallRecord,
 *   log: import('../log.js').Log,
 *   reload?: () => void
 * }} Context `reload` reads `config` and `install` again, in case the installer changed them.
 *
 * @typedef {{
 *   state: 'ready' | 'not-installed' | 'signed-out' | 'outdated' | 'error',
 *   version?: string, path?: string, account?: string, detail?: string
 * }} EngineStatus Same as LocalEngineStatus in src/shared/types.ts.
 *
 * @typedef {{
 *   model: string,
 *   system: string,
 *   user: string,
 *   signal: AbortSignal,
 *   onText: (text: string) => void,
 *   onActivity: () => void
 * }} TranslateJob `model` is '' for the engine's default. `onActivity` marks any sign of life.
 *
 * @typedef {{ model?: string, truncated: boolean }} TranslateResult
 * @typedef {{ models: { value: string, label: string }[], defaultModel?: string }} ModelList
 */

/** What every engine shares: finding its CLI, starting it, reporting on it. */
export class Engine {
  /** @type {{ key: string, version: string } | undefined} */
  #version;

  /** @param {Context} context @param {import('../constants.js').EngineId} id */
  constructor(context, id) {
    this.context = context;
    this.id = id;
    this.info = ENGINES[id];
  }

  /** @returns {import('../discovery.js').Cli} */
  locate() {
    const { sys, config, install } = this.context;
    const { cli, name, install: command } = this.info;
    const found = findCli(cli, sys, { configured: config[cli]?.path, found: install.found?.[cli] });
    if (!found) throw new BridgeError('cli-missing', `${name} was not found. Install it with: ${command}`);
    return found;
  }

  /**
   * @param {import('../discovery.js').Cli} cli @param {string[]} args
   * @param {Record<string, string | undefined>} [extraEnv]
   */
  launch(cli, args, extraEnv = {}) {
    const { sys, files, config } = this.context;
    return {
      command: cli.command,
      args: [...cli.prefix, ...args],
      cwd: ensureDir(files.work),
      env: childEnv(sys, cli, config, extraEnv)
    };
  }

  /** The dotted version a CLI reports, remembered until its file changes. */
  async version(/** @type {import('../discovery.js').Cli} */ cli) {
    const file = cli.prefix[0] ?? cli.command;
    const key = `${file}:${statSync(file).mtimeMs}`;
    if (this.#version?.key === key) return this.#version.version;
    const result = await run(this.launch(cli, ['--version']));
    const version = /\d+\.\d+\.\d+(?:-[\w.]+)?/.exec(result.stdout)?.[0];
    if (!version) {
      const reason = result.timedOut ? 'it did not answer' : cleanDetail(result.stderr || result.error?.message);
      throw new BridgeError('cli-error', `${this.info.name} at ${cli.path} could not be started. ${reason}`.trim());
    }
    this.#version = { key, version };
    return version;
  }

  /** @returns {BridgeError} */
  outdated(detail = 'cannot be used without its tools') {
    return new BridgeError(
      'cli-outdated',
      `This version of ${this.info.name} ${detail}. Update it with: ${this.info.update}`
    );
  }

  /**
   * Never fails: a problem is the answer.
   *
   * @param {boolean} refresh
   * @returns {Promise<EngineStatus>}
   */
  async status(refresh) {
    /** @type {{ version?: string, path?: string }} */
    const known = {};
    if (refresh) this.context.reload?.();
    try {
      const cli = this.locate();
      known.path = cli.path;
      known.version = await this.version(cli);
      return { ...known, ...(await this.check(cli, known.version, refresh)) };
    } catch (error) {
      const failure = toBridgeError(error);
      return { ...known, state: STATE_FOR[failure.code] ?? 'error', detail: failure.message };
    }
  }

  /* Implemented by each engine. */

  /**
   * @param {import('../discovery.js').Cli} _cli @param {string} _version @param {boolean} _refresh
   * @returns {Promise<EngineStatus>}
   */
  async check(_cli, _version, _refresh) {
    throw new Error('not implemented');
  }

  /** @returns {Promise<ModelList>} */
  async models() {
    throw new Error('not implemented');
  }

  /** @param {TranslateJob} _job @returns {Promise<TranslateResult>} */
  async translate(_job) {
    throw new Error('not implemented');
  }

  /** Clean up what a CLI would keep. Processes are killed separately. */
  async stop() {}
}

/** @type {Partial<Record<import('../errors.js').ErrorCode, EngineStatus['state']>>} */
const STATE_FOR = {
  'cli-missing': 'not-installed',
  'cli-signed-out': 'signed-out',
  'cli-outdated': 'outdated',
  'cli-unsafe': 'outdated'
};

/**
 * For a CLI that starts its answer again after the connection broke. What was
 * already passed on cannot be taken back, so the translation has to fail.
 */
export const interrupted = () => new BridgeError('network', 'The connection broke in the middle of the answer.');

/** "chatgpt_plus" becomes "Chatgpt Plus". */
export function titleCase(/** @type {string} */ text) {
  return text
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Settle with `work`, or reject as soon as `signal` aborts.
 *
 * @template T
 * @param {Promise<T>} work @param {AbortSignal} signal
 * @returns {Promise<T>}
 */
export function abortable(work, signal) {
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}
