import { createHash, randomBytes } from 'node:crypto';
import { readdirSync, statSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { abortable } from '../abort.js';
import { LIMITS } from '../constants.js';
import { BridgeError, classifyFailure, unsafe } from '../errors.js';
import { ManagedProcess } from '../process.js';
import { RpcProcess } from '../rpc.js';
import { removeFile, writeFileAtomic } from '../store.js';
import { WarmPool } from '../warm.js';
import { interrupted } from './engine.js';
import { AGENT, LEFTOVER_MS, mcpNames } from './opencode-shared.js';

const GUARD = fileURLToPath(new URL('../guard.js', import.meta.url));

/** For questions that involve no translation. */
const NEUTRAL_PROMPT = 'You are a translation engine.';

/** One `opencode acp`, bound to one system prompt. */
class AcpProcess {
  /** @type {Map<string, { update: (update: any) => void, fail: (error: Error) => void }>} By session id. */
  sessions = new Map();

  /** @param {import('./opencode.js').OpencodeEngine} engine @param {string} system @param {string[]} mcp */
  constructor(engine, system, mcp) {
    this.cwd = engine.context.files.work;
    // A file named by `{file:…}` is inserted as it is, while `{file:…}` or
    // `{env:…}` written into the configuration itself would be expanded.
    this.promptFile = path.join(engine.context.files.prompts, `${randomBytes(8).toString('hex')}.txt`);
    writeFileAtomic(this.promptFile, system);
    const reference = this.promptFile.replaceAll('\\', '/');
    if (/[{}]/.test(reference)) throw new BridgeError('internal', 'The bridge folder has a name OpenCode cannot read.');

    const off = { disabled: true };
    const config = {
      default_agent: AGENT,
      agents: {
        [AGENT]: {
          mode: 'primary',
          description: 'Polyglot translation',
          system: `{file:${reference}}`,
          permissions: [{ action: '*', resource: '*', effect: 'deny' }]
        },
        build: off,
        plan: off,
        general: off,
        explore: off,
        // Would spend a model call on naming a session we delete.
        title: off
      },
      // Version 2 ignores an entry that is not complete.
      mcp: { servers: Object.fromEntries(mcp.map((name) => [name, { type: 'local', command: ['off'], disabled: true }])) }
    };
    const launch = engine.launch(engine.locate(), ['acp'], engine.environment(config, 2));
    this.rpc = new RpcProcess(launch, {
      name: 'OpenCode',
      envelope: { jsonrpc: '2.0' },
      onNotification: (method, params) => {
        if (method === 'session/update') this.sessions.get(params.sessionId)?.update(params.update ?? {});
      },
      onRequest: (method, params) => {
        this.sessions.get(params.sessionId)?.fail(unsafe('OpenCode asked to use a tool.'));
        return method === 'session/request_permission'
          ? { result: { outcome: { outcome: 'cancelled' } } }
          : { error: { code: -32601, message: 'Not available in this client.' } };
      }
    });
    this.rpc.closed.then(() => {
      removeFile(this.promptFile);
      for (const session of this.sessions.values()) session.fail(this.rpc.exitError());
    });
  }

  get alive() {
    return this.rpc.alive;
  }

  async open() {
    try {
      await this.rpc.request('initialize', {
        protocolVersion: 1,
        clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false }
      });
      return this;
    } catch (error) {
      this.rpc.kill();
      throw error;
    }
  }

  /** @returns {Promise<{ id: string, options: any[] }>} */
  async openSession() {
    const answer = await this.rpc.request('session/new', { cwd: this.cwd, mcpServers: [] });
    if (typeof answer.sessionId !== 'string') throw new BridgeError('cli-error', 'OpenCode did not open a session.');
    return { id: answer.sessionId, options: answer.configOptions ?? [] };
  }

  /** @param {string} sessionId */
  async deleteSession(sessionId) {
    if (this.alive) await this.rpc.request('session/delete', { sessionId }, 2000).catch(() => {});
  }

  async stop() {
    await Promise.all([...this.sessions.keys()].map((id) => this.deleteSession(id)));
    this.rpc.kill();
  }
}

/** OpenCode 2 and later. */
export class OpencodeAcp {
  /** @type {Promise<string[]> | undefined} */
  #mcp;
  /** @type {Map<string, string>} */
  #prompts = new Map();
  #cleaned = false;

  /** @param {import('./opencode.js').OpencodeEngine} engine */
  constructor(engine) {
    this.engine = engine;
    /**
     * The system prompt is fixed when the process starts, and there are only a
     * couple per target language, so a few warm processes cover normal use.
     * @type {WarmPool<AcpProcess>}
     */
    this.pool = new WarmPool((key) => this.#start(this.#prompts.get(key) ?? NEUTRAL_PROMPT), 3);
  }

  /** @param {string} system */
  async #start(system) {
    this.#mcp ??= this.#findMcp().catch((error) => {
      // Their tools stay denied either way; the servers would only start for nothing.
      this.engine.context.log('opencode-mcp-unknown', { message: error.message });
      return [];
    });
    const server = await new AcpProcess(this.engine, system, await this.#mcp).open();
    if (!this.#cleaned) {
      this.#cleaned = true;
      this.#dropLeftovers(server).catch(() => {});
    }
    return server;
  }

  /** ACP does not tell which MCP servers are configured, so ask OpenCode's own server once. */
  async #findMcp() {
    const password = randomBytes(24).toString('base64url');
    const launch = this.engine.launch(this.engine.locate(), ['serve', '--hostname', '127.0.0.1', '--port', '0'], {
      ...this.engine.environment({}, 2),
      OPENCODE_PASSWORD: password,
      OPENCODE_SERVER_PASSWORD: password
    });
    /** @type {(port: string) => void} */
    let listening = () => {};
    const port = new Promise((resolve) => (listening = resolve));
    const server = new ManagedProcess(
      { ...launch, command: process.execPath, args: [GUARD, launch.command, ...launch.args] },
      (line) => {
        const found = /http:\/\/127\.0\.0\.1:(\d+)/.exec(line)?.[1];
        if (found) listening(found);
      }
    );
    /** @type {NodeJS.Timeout | undefined} */
    let timer;
    const gaveUp = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('no answer')), 10_000);
      server.closed.then(() => reject(new Error('stopped')));
    });
    try {
      const sources = await Promise.race([
        port.then((value) => getJson(`http://127.0.0.1:${value}/api/config`, `opencode:${password}`)),
        gaveUp
      ]);
      return (Array.isArray(sources) ? sources : []).flatMap((source) => mcpNames(source.info?.mcp?.servers));
    } finally {
      clearTimeout(timer);
      server.kill();
    }
  }

  /** @param {AcpProcess} server */
  async #dropLeftovers(server) {
    const { prompts } = this.engine.context.files;
    for (const name of readdirSync(prompts)) {
      const file = path.join(prompts, name);
      if (Date.now() - statSync(file).mtimeMs > LEFTOVER_MS) removeFile(file);
    }
    const answer = await server.rpc.request('session/list', { cwd: server.cwd });
    for (const session of answer.sessions ?? []) {
      if (session.cwd === server.cwd && Date.now() - Date.parse(session.updatedAt) > LEFTOVER_MS) {
        await server.deleteSession(session.sessionId);
      }
    }
  }

  /** @returns {Promise<import('./engine.js').ModelList>} */
  async models() {
    return this.pool.use(this.pool.anyKey() ?? '', async (server) => {
      const session = await server.openSession();
      server.deleteSession(session.id);
      this.#requireAgent(session.options);
      const option = session.options.find((item) => item.id === 'model');
      // Options may come in groups.
      const items = (option?.options ?? []).flatMap((/** @type {any} */ item) => item.options ?? [item]);
      return {
        models: items
          .filter((/** @type {any} */ item) => typeof item.value === 'string')
          .map((/** @type {any} */ item) => ({ value: item.value, label: String(item.name ?? item.value) })),
        defaultModel: typeof option?.currentValue === 'string' ? option.currentValue : undefined
      };
    });
  }

  /** @param {any[]} options */
  #requireAgent(options) {
    const mode = options.find((item) => item.id === 'mode');
    if (mode?.currentValue !== AGENT) throw this.engine.outdated('did not load the agent without tools');
  }

  /** @param {import('./engine.js').TranslateJob} job */
  async translate(job) {
    const key = createHash('sha256').update(job.system).digest('hex');
    this.#prompts.set(key, job.system);
    if (this.#prompts.size > 50) this.#prompts.delete(/** @type {string} */ (this.#prompts.keys().next().value));

    return this.pool.use(key, async (server) => {
      const { id: sessionId, options: initial } = await server.openSession();
      let running = false;
      try {
        /** @type {(error: Error) => void} */
        let fail = () => {};
        const failed = new Promise((_, reject) => (fail = reject));
        failed.catch(() => {});
        server.sessions.set(sessionId, { fail, update: followUpdates(job, fail) });

        if (job.signal.aborted) throw job.signal.reason;
        this.#requireAgent(initial);
        let options = initial;
        if (job.model) {
          const change = { sessionId, configId: 'model', value: job.model };
          const answer = await abortable(server.rpc.request('session/set_config_option', change), job.signal);
          options = answer.configOptions ?? [];
          this.#requireAgent(options);
        }

        running = true;
        const prompt = server.rpc.request(
          'session/prompt',
          { sessionId, prompt: [{ type: 'text', text: job.user }] },
          LIMITS.totalMs
        );
        const answer = await abortable(Promise.race([prompt, failed]), job.signal);
        running = false;
        if (answer.stopReason === 'refusal') {
          throw new BridgeError('refused', 'The model declined to translate this text.');
        }
        const model = options.find((/** @type {any} */ item) => item.id === 'model')?.currentValue;
        return { model, truncated: answer.stopReason === 'max_tokens' };
      } finally {
        if (running && server.alive) server.rpc.notify('session/cancel', { sessionId });
        await server.deleteSession(sessionId);
        server.sessions.delete(sessionId);
      }
    }, job.signal);
  }

  refresh() {
    this.#mcp = undefined;
    this.pool.retire();
  }

  async stop() {
    await this.pool.stop();
  }
}

/** @param {import('./engine.js').TranslateJob} job @param {(error: Error) => void} fail */
function followUpdates(job, fail) {
  let answering = false;
  return (/** @type {any} */ update) => {
    job.onActivity();
    if (update.sessionUpdate === 'agent_message_chunk') {
      if (update.content?.type !== 'text') return;
      answering = true;
      job.onText(String(update.content.text ?? ''));
    } else if (/^tool_call/.test(update.sessionUpdate ?? '')) {
      fail(unsafe('OpenCode tried to use a tool.'));
    } else {
      const retry = update._meta?.['opencode/retry'];
      if (!retry) return;
      // It would go on for as long as the provider refuses.
      if (answering) fail(interrupted());
      else if (retry.attempt >= 3) fail(classifyFailure(retry.error?.message, retry.error?.status));
    }
  };
}

/** @param {string} url @param {string} auth @returns {Promise<any>} */
function getJson(url, auth) {
  return new Promise((resolve, reject) => {
    http
      .get(url, { auth, agent: false }, (response) => {
        let text = '';
        response.setEncoding('utf8').on('data', (chunk) => (text += chunk));
        response.on('error', reject).on('end', () => {
          try {
            resolve(JSON.parse(text));
          } catch (error) {
            reject(error);
          }
        });
      })
      .on('error', reject);
  });
}
