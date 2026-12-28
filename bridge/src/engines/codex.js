import { abortable } from '../abort.js';
import { VERSION } from '../constants.js';
import { BridgeError, classifyFailure, unsafe } from '../errors.js';
import { RpcError, RpcProcess } from '../rpc.js';
import { WarmPool } from '../warm.js';
import { Engine, interrupted, titleCase } from './engine.js';

/** Codex sends this twice, so it only sets the scene; the real prompt goes in developerInstructions. */
const BASE_INSTRUCTIONS = 'You are a translation engine. Follow the developer instructions exactly.';

/** Items that mean Codex is acting rather than answering. */
const ACTION_ITEM = /command|exec|tool|file|patch|search|image|browser|agentTool|computer/i;
/** The same in the model's own words, e.g. `function_call`. */
const RAW_CALL = /_call$/;

/**
 * @typedef {{
 *   notify: (method: string, params: any) => void,
 *   fail: (error: Error) => void
 * }} Turn
 *
 * @typedef {{ id: string, model: string, displayName?: string, isDefault?: boolean, hidden?: boolean,
 *   supportedReasoningEfforts?: { reasoningEffort: string }[] }} CodexModel
 */

/** One `codex app-server`, which can run several threads at once. */
class CodexServer {
  /** @type {Map<string, Turn>} By thread id. */
  turns = new Map();
  /** @type {CodexModel[]} */
  models = [];
  signedIn = false;
  /** @type {string | undefined} */
  account;

  /** @param {{ command: string, args: string[], cwd: string, env: Record<string, string | undefined> }} launch */
  constructor(launch) {
    this.cwd = launch.cwd;
    this.rpc = new RpcProcess(launch, {
      name: 'Codex',
      onNotification: (method, params) => this.turns.get(params.threadId)?.notify(method, params),
      onRequest: (method, params) => {
        if (method.startsWith('item/') || /approval/i.test(method)) {
          this.turns.get(params.threadId ?? params.conversationId)?.fail(unsafe('Codex asked to use a tool.'));
        }
        return { error: { code: -32601, message: 'Not available in this client.' } };
      }
    });
    this.rpc.closed.then(() => {
      for (const turn of this.turns.values()) turn.fail(this.rpc.exitError());
    });
  }

  get alive() {
    return this.rpc.alive;
  }

  async open() {
    try {
      await this.rpc.request('initialize', {
        clientInfo: { name: 'polyglot_bridge', title: 'Polyglot', version: VERSION },
        capabilities: { experimentalApi: true }
      });
      this.rpc.notify('initialized');
      const answer = await this.rpc.request('account/read', { refreshToken: false });
      this.signedIn = Boolean(answer.account) || answer.requiresOpenaiAuth === false;
      this.account = accountLabel(answer.account);
      const list = await this.rpc.request('model/list', {});
      this.models = (Array.isArray(list.data) ? list.data : []).filter(
        (/** @type {CodexModel} */ model) => !model.hidden && typeof (model.model || model.id) === 'string'
      );
      return this;
    } catch (error) {
      this.stop();
      throw error;
    }
  }

  /**
   * A thread with nothing but our instructions. `isolatedDynamicTools` leaves
   * out built-in tools, MCP servers, hooks and AGENTS.md; a Codex that does not
   * know it ignores the field, so the answer must confirm it.
   *
   * @param {string} system @param {string} model
   * @returns {Promise<{ id: string, model?: string }>}
   */
  async startThread(system, model) {
    const answer = await this.rpc.request('thread/start', {
      ...(model ? { model } : {}),
      isolatedDynamicTools: true,
      dynamicTools: [],
      environments: [],
      ephemeral: true,
      // Without these, a call to a tool that does not exist stays invisible.
      experimentalRawEvents: true,
      sandbox: 'read-only',
      approvalPolicy: 'never',
      cwd: this.cwd,
      baseInstructions: BASE_INSTRUCTIONS,
      developerInstructions: system
    });
    const id = answer.thread?.id;
    if (typeof id !== 'string') throw new BridgeError('cli-error', 'Codex did not open a conversation.');
    if (answer.isolatedDynamicTools !== true) {
      this.closeThread(id);
      throw new BridgeError('cli-outdated', 'not isolated');
    }
    return { id, model: answer.model };
  }

  closeThread(/** @type {string} */ threadId) {
    if (this.alive) this.rpc.request('thread/unsubscribe', { threadId }).catch(() => {});
  }

  /** `low` where the model has it. */
  effort(/** @type {string | undefined} */ model) {
    const known = this.models.find((item) => item.model === model || item.id === model);
    const efforts = known?.supportedReasoningEfforts?.map((item) => item.reasoningEffort);
    return !efforts || efforts.includes('low') ? 'low' : undefined;
  }

  stop() {
    this.rpc.kill();
  }
}

/** Codex, through its app-server. */
export class CodexEngine extends Engine {
  /** @type {WarmPool<CodexServer>} */
  pool;

  constructor(/** @type {import('./engine.js').Context} */ context) {
    super(context, 'codex-cli');
    this.pool = new WarmPool(() => this.#startServer());
  }

  async #startServer() {
    const cli = this.locate();
    const home = this.context.config.codex?.home;
    const launch = this.launch(cli, ['app-server'], home ? { CODEX_HOME: home } : {});
    try {
      return await new CodexServer(launch).open();
    } catch (error) {
      throw this.#explain(error);
    }
  }

  /** @param {import('../discovery.js').Cli} _cli @param {string} _version @param {boolean} refresh */
  async check(_cli, _version, refresh) {
    // A running server keeps the sign-in it started with.
    if (refresh) this.pool.retire();
    return this.pool.use('', async (server) => {
      if (!server.signedIn) {
        this.pool.retire();
        return { state: /** @type {const} */ ('signed-out'), detail: `Run: ${this.info.login}` };
      }
      const thread = await server.startThread('Translate.', '').catch((error) => {
        throw this.#explain(error);
      });
      server.closeThread(thread.id);
      return { state: /** @type {const} */ ('ready'), account: server.account };
    });
  }

  async models() {
    return this.pool.use('', async (server) => {
      const fallback = server.models.find((item) => item.isDefault);
      return {
        models: server.models.map((item) => ({
          value: item.model || item.id,
          label: item.displayName || item.model || item.id
        })),
        defaultModel: fallback && (fallback.model || fallback.id)
      };
    });
  }

  /** @param {import('./engine.js').TranslateJob} job */
  async translate(job) {
    return this.pool.use('', async (server) => {
      try {
        // Codex would keep trying without a sign-in for minutes.
        if (!server.signedIn) throw new BridgeError('cli-signed-out', `Run: ${this.info.login}`);
        return await this.#turn(server, job);
      } catch (error) {
        const failure = this.#explain(error);
        if (failure.code === 'cli-signed-out') this.pool.retire();
        throw failure;
      }
    }, job.signal);
  }

  /** @param {CodexServer} server @param {import('./engine.js').TranslateJob} job */
  async #turn(server, job) {
    const opening = server.startThread(job.system, job.model);
    const thread = await abortable(opening, job.signal).catch((error) => {
      opening.then(({ id }) => server.closeThread(id), () => {});
      throw error;
    });
    /** @type {(status: string) => void} */
    let finish = () => {};
    /** @type {(error: Error) => void} */
    let fail = () => {};
    const finished = new Promise((resolve, reject) => ((finish = resolve), (fail = reject)));
    finished.catch(() => {});

    /** Messages that already arrived as deltas, and ones that are thinking aloud. */
    const streamed = new Set();
    const commentary = new Set();
    let ended = false;
    let retries = 0;
    server.turns.set(thread.id, {
      fail,
      notify(method, params) {
        job.onActivity();
        const item = params.item;
        if (method === 'item/started' && ACTION_ITEM.test(item?.type ?? '')) {
          fail(unsafe('Codex tried to use a tool.'));
        } else if (method === 'rawResponseItem/completed') {
          // Codex would refuse and ask the model again, over and over.
          if (RAW_CALL.test(item?.type ?? '')) fail(unsafe('The model tried to use a tool.'));
        } else if (method === 'item/started' && item?.phase === 'commentary') {
          commentary.add(item.id);
        } else if (method === 'item/agentMessage/delta' && !commentary.has(params.itemId)) {
          streamed.add(params.itemId);
          job.onText(String(params.delta ?? ''));
        } else if (method === 'item/completed' && item?.type === 'agentMessage') {
          if (!streamed.has(item.id) && !commentary.has(item.id)) job.onText(String(item.text ?? ''));
        } else if (method === 'error' && params.willRetry === true) {
          // Offline, it would wait for the network without an end.
          if (streamed.size) fail(interrupted());
          else if (++retries >= 3) fail(turnFailure(params.error));
        } else if (method === 'error') {
          ended = true;
          fail(turnFailure(params.error));
        } else if (method === 'turn/completed') {
          ended = true;
          if (params.turn?.status === 'completed') finish('completed');
          else fail(turnFailure(params.turn?.error));
        }
      }
    });

    const effort = server.effort(job.model || thread.model);
    const started = server.rpc.request('turn/start', {
      threadId: thread.id,
      input: [{ type: 'text', text: job.user, text_elements: [] }],
      ...(effort ? { effort } : {})
    });
    try {
      await abortable(started, job.signal);
      await abortable(finished, job.signal);
      return { model: thread.model, truncated: false };
    } catch (error) {
      if (!ended) await this.#interrupt(server, thread.id, started);
      throw error;
    } finally {
      server.turns.delete(thread.id);
      server.closeThread(thread.id);
    }
  }

  /**
   * End a turn nobody waits for, which would otherwise keep spending the user's
   * plan. A server that does not react gets no new work, and ends with the
   * translations it still has.
   *
   * @param {CodexServer} server @param {string} threadId @param {Promise<any>} started
   */
  async #interrupt(server, threadId, started) {
    try {
      const { turn } = await abortable(started, AbortSignal.timeout(2000));
      await server.rpc.request('turn/interrupt', { threadId, turnId: turn.id }, 2000);
    } catch (error) {
      if (!(error instanceof RpcError)) await this.pool.retireServer(server);
    }
  }

  /** @param {unknown} error */
  #explain(error) {
    if (error instanceof BridgeError) {
      return error.code === 'cli-outdated' || /unrecognized subcommand|unexpected argument/i.test(error.message)
        ? this.outdated()
        : error;
    }
    if (error instanceof RpcError) {
      // -32601: the method does not exist in this version.
      return error.code === -32601 ? this.outdated() : classifyFailure(error.message);
    }
    return classifyFailure(error instanceof Error ? error.message : String(error));
  }

  async stop() {
    await this.pool.stop();
  }
}

/** @type {Record<string, import('../errors.js').ErrorCode>} */
const ERROR_INFO = {
  usageLimitExceeded: 'rate-limited',
  sessionBudgetExceeded: 'rate-limited',
  rateLimitExceeded: 'rate-limited',
  apiKeySpendLimitExceeded: 'rate-limited',
  projectSpendLimitExceeded: 'rate-limited',
  organizationSpendLimitExceeded: 'rate-limited',
  gatewaySpendLimitExceeded: 'rate-limited',
  modelNotFound: 'model-unavailable',
  unauthorized: 'cli-signed-out',
  cyberPolicy: 'refused',
  bioPolicy: 'refused',
  misalignmentPolicyViolation: 'refused'
};

/** @param {any} error A Codex TurnError. */
function turnFailure(error) {
  const info = error?.codexErrorInfo;
  const status = info && typeof info === 'object' ? /** @type {any} */ (Object.values(info)[0])?.httpStatusCode : undefined;
  const failure = classifyFailure(error?.message ?? 'Codex stopped without an answer.', status);
  const code = typeof info === 'string' ? ERROR_INFO[info] : undefined;
  if (code) return new BridgeError(code, failure.message);
  // No status on a connection failure means there was no answer at all.
  if (info && typeof info === 'object' && status == null && failure.code === 'cli-error' && /httpConnectionFailed|responseStream/.test(Object.keys(info)[0])) {
    return new BridgeError('network', failure.message);
  }
  return failure;
}

/** @param {any} account */
function accountLabel(account) {
  if (!account) return undefined;
  if (account.type === 'chatgpt') return `ChatGPT ${titleCase(String(account.planType ?? ''))}`.trim();
  return /** @type {Record<string, string>} */ ({ apiKey: 'API key', amazonBedrock: 'Amazon Bedrock', gcp: 'Google Cloud' })[account.type];
}
