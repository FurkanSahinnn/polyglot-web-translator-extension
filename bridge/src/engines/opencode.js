import { existsSync } from 'node:fs';
import path from 'node:path';
import { BridgeError, classifyFailure } from '../errors.js';
import { ensureDir } from '../paths.js';
import { RpcError } from '../rpc.js';
import { writeFileAtomic } from '../store.js';
import { Engine } from './engine.js';
import { OpencodeAcp } from './opencode-acp.js';
import { OpencodeServe } from './opencode-serve.js';

/**
 * OpenCode. Version 1 is driven through its HTTP server, version 2 through the
 * Agent Client Protocol, which only then learned to load an agent we define.
 */
export class OpencodeEngine extends Engine {
  /** @type {{ version: string, driver: OpencodeServe | OpencodeAcp } | undefined} */
  #current;

  constructor(/** @type {import('./engine.js').Context} */ context) {
    super(context, 'opencode-cli');
  }

  /** @param {string} version */
  async #driver(version) {
    if (this.#current?.version === version) return this.#current.driver;
    const major = Number(version.split('.')[0]);
    if (major < 1) {
      throw this.outdated(`(${version}, a preview build) is not supported`);
    }
    const previous = this.#current;
    const driver = major === 1 ? new OpencodeServe(this) : new OpencodeAcp(this);
    // Set before anything is awaited, or a second request would start its own.
    this.#current = { version, driver };
    await previous?.driver.stop();
    return driver;
  }

  /** @param {import('../discovery.js').Cli} _cli @param {string} version @param {boolean} refresh */
  async check(_cli, version, refresh) {
    const driver = await this.#driver(version);
    if (refresh) driver.refresh();
    const { models } = await driver.models().catch((error) => {
      throw this.explain(error);
    });
    // There is no single account: each provider is signed in on its own, and
    // some models are free without any.
    if (!models.length) {
      return { state: /** @type {const} */ ('signed-out'), detail: `No model is available. Run: ${this.info.login}` };
    }
    const providers = [...new Set(models.map((model) => model.value.split('/')[0]))];
    const shown = providers.slice(0, 3).join(', ') + (providers.length > 3 ? ` +${providers.length - 3}` : '');
    return { state: /** @type {const} */ ('ready'), account: shown };
  }

  async models() {
    const driver = await this.#driver(await this.version(this.locate()));
    return driver.models().catch((error) => {
      throw this.explain(error);
    });
  }

  /** @param {import('./engine.js').TranslateJob} job */
  async translate(job) {
    const driver = await this.#driver(await this.version(this.locate()));
    try {
      return await driver.translate(job);
    } catch (error) {
      const failure = this.explain(error);
      if (failure.code === 'cli-signed-out') driver.pool.retire();
      throw failure;
    }
  }

  async stop() {
    await this.#current?.driver.stop();
  }

  /**
   * Environment for either version. The configuration reaches OpenCode through
   * it, and OpenCode expands `{file:…}` and `{env:…}` inside that text, so
   * nothing that came with a request may ever be put there.
   *
   * @param {Record<string, unknown>} config
   * @param {number} major
   */
  environment(config, major) {
    return {
      OPENCODE_CONFIG_CONTENT: JSON.stringify(config),
      OPENCODE_DISABLE_PROJECT_CONFIG: '1',
      OPENCODE_DISABLE_CLAUDE_CODE: '1',
      OPENCODE_DISABLE_AUTOUPDATE: '1',
      OPENCODE_DISABLE_LSP_DOWNLOAD: '1',
      OPENCODE_DISABLE_FILEWATCHER: '1',
      OPENCODE_PERMISSION: undefined,
      ...this.#withoutGlobalInstructions(major)
    };
  }

  /**
   * Keep the user's global AGENTS.md, written for coding, out of translations.
   *
   * Version 1 reads only the first AGENTS.md it finds and looks in
   * OPENCODE_CONFIG_DIR first, so an empty one there wins. Version 2 uses that
   * folder in place of the user's own, so their configuration file, which may
   * define providers, is named separately. That takes one file; with several we
   * leave everything alone.
   *
   * @param {number} major @returns {Record<string, string>}
   */
  #withoutGlobalInstructions(major) {
    const { sys, files } = this.context;
    if (sys.env.OPENCODE_CONFIG_DIR) return {};
    const dir = path.join(ensureDir(files.opencode), `v${Math.min(major, 2)}`);
    if (major === 1) {
      const instructions = path.join(dir, 'AGENTS.md');
      if (!existsSync(instructions)) writeFileAtomic(instructions, '\n');
      return { OPENCODE_CONFIG_DIR: dir };
    }
    if (sys.env.OPENCODE_CONFIG) return {};
    const own = path.join(sys.env.XDG_CONFIG_HOME || path.join(sys.home, '.config'), 'opencode');
    const configs = ['config.json', 'opencode.json', 'opencode.jsonc']
      .map((name) => path.join(own, name))
      .filter((file) => existsSync(file));
    if (configs.length > 1) return {};
    ensureDir(dir);
    return { OPENCODE_CONFIG_DIR: dir, ...(configs[0] ? { OPENCODE_CONFIG: configs[0] } : {}) };
  }

  /** @param {unknown} error @returns {BridgeError} */
  explain(error) {
    if (error instanceof BridgeError) return error;
    if (error instanceof RpcError) {
      const text = error.message.replace(/^(?:Internal error|Invalid params): */i, '');
      if (error.code === -32601) return this.outdated();
      if (error.code === -32000) return new BridgeError('cli-signed-out', text);
      const kind = String(error.data?.errorName ?? '');
      if (/limit|rate|quota/i.test(kind)) return new BridgeError('rate-limited', text);
      return classifyFailure(text, error.data?.status);
    }
    return classifyFailure(error instanceof Error ? error.message : String(error));
  }
}
