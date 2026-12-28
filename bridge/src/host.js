import { ENGINES, LIMITS, PROTOCOL_VERSION, VERSION } from './constants.js';
import { ClaudeEngine } from './engines/claude.js';
import { CodexEngine } from './engines/codex.js';
import { OpencodeEngine } from './engines/opencode.js';
import { BridgeError, toBridgeError } from './errors.js';
import { splitText } from './framing.js';
import { killAll } from './process.js';
import { parseRequest, requestId } from './validate.js';

/** @param {import('./engines/engine.js').Context} context */
export function createEngines(context) {
  return {
    'claude-cli': new ClaudeEngine(context),
    'codex-cli': new CodexEngine(context),
    'opencode-cli': new OpencodeEngine(context)
  };
}

/** Lets a few jobs run at once and keeps the rest in order. */
class Slots {
  active = 0;
  /** @type {(() => void)[]} */
  waiting = [];

  /** @param {{ concurrentPerEngine: number, queuedPerEngine: number }} limits */
  constructor(limits) {
    this.limits = limits;
  }

  /** Resolves with the function that gives the slot back. @param {AbortSignal} signal @returns {Promise<() => void>} */
  take(signal) {
    return new Promise((resolve, reject) => {
      const start = () => {
        signal.removeEventListener('abort', leave);
        this.active++;
        resolve(() => {
          this.active--;
          this.waiting.shift()?.();
        });
      };
      const leave = () => {
        this.waiting = this.waiting.filter((item) => item !== start);
        reject(signal.reason);
      };
      if (this.active < this.limits.concurrentPerEngine) start();
      else if (this.waiting.length >= this.limits.queuedPerEngine) {
        reject(new BridgeError('rate-limited', 'Too many translations are waiting.'));
      } else {
        this.waiting.push(start);
        signal.addEventListener('abort', leave, { once: true });
      }
    });
  }
}

/** Answers requests. Knows nothing about how they arrive. */
export class Host {
  #greeted = false;
  #closing = false;
  /** @type {Map<string, AbortController>} Running translations. */
  #running = new Map();
  /** @type {Map<string, Slots>} */
  #slots = new Map();
  /** @type {Map<string, { at: number, status: Promise<import('./engines/engine.js').EngineStatus> }>} */
  #statuses = new Map();

  /**
   * @param {{
   *   engines: Record<string, import('./engines/engine.js').Engine>,
   *   send: (reply: Record<string, unknown>) => void,
   *   log: import('./log.js').Log,
   *   limits?: Partial<typeof LIMITS>
   * }} options
   */
  constructor({ engines, send, log, limits }) {
    this.engines = engines;
    this.limits = { ...LIMITS, ...limits };
    this.log = log;
    this.send = (/** @type {Record<string, unknown>} */ reply) => {
      if (!this.#closing) send(reply);
    };
    for (const id of Object.keys(ENGINES)) this.#slots.set(id, new Slots(this.limits));
  }

  /** @param {unknown} message */
  async handle(message) {
    const id = requestId(message);
    try {
      await this.#answer(parseRequest(message));
    } catch (error) {
      const failure = toBridgeError(error);
      this.log('error', { id, code: failure.code, message: failure.message });
      this.send({ type: 'error', id, code: failure.code, message: failure.message });
    }
  }

  /** @param {import('./validate.js').Request} request */
  async #answer(request) {
    const { id } = request;
    if (request.type === 'hello') {
      if (request.protocol !== PROTOCOL_VERSION) {
        throw new BridgeError(
          'unsupported-protocol',
          `This bridge speaks protocol ${PROTOCOL_VERSION}, the extension asked for ${request.protocol}.`
        );
      }
      this.#greeted = true;
      this.send({ type: 'hello', id, protocol: PROTOCOL_VERSION, version: VERSION, platform: process.platform });
      return;
    }
    if (request.type === 'cancel') {
      this.#running.get(id)?.abort(new BridgeError('cancelled', 'Cancelled.'));
      return;
    }
    if (!this.#greeted) throw new BridgeError('bad-request', 'Say hello first.');

    if (request.type === 'status') {
      const status = await this.#status(request.engine, request.refresh === true);
      this.send({ type: 'status', id, engine: request.engine, status });
    } else if (request.type === 'models') {
      this.send({ type: 'models', id, ...(await this.engines[request.engine].models()) });
    } else {
      await this.#translate(request);
    }
  }

  /** @param {string} engine @param {boolean} refresh */
  #status(engine, refresh) {
    const cached = this.#statuses.get(engine);
    if (!refresh && cached && Date.now() - cached.at < this.limits.statusCacheMs) return cached.status;
    const entry = { at: Date.now(), status: this.engines[engine].status(refresh) };
    this.#statuses.set(engine, entry);
    return entry.status;
  }

  /** @param {Extract<import('./validate.js').Request, { type: 'translate' }>} request */
  async #translate(request) {
    const { id, engine } = request;
    if (this.#running.has(id)) throw new BridgeError('bad-request', 'This id is already in use.');
    const controller = new AbortController();
    this.#running.set(id, controller);

    /** @type {(() => void) | undefined} */
    let release;
    /** @type {NodeJS.Timeout | undefined} */
    let idle;
    /** @type {NodeJS.Timeout | undefined} */
    let total;
    const started = Date.now();
    let sent = 0;
    try {
      release = await /** @type {Slots} */ (this.#slots.get(engine)).take(controller.signal);
      const expire = (/** @type {string} */ detail) => controller.abort(new BridgeError('timeout', detail));
      const touch = () => {
        clearTimeout(idle);
        // Output can still arrive while a finished process is being stopped.
        if (this.#running.get(id) !== controller) return;
        idle = setTimeout(() => expire('The tool stopped answering.'), this.limits.idleMs);
      };
      touch();
      total = setTimeout(() => expire('The translation took too long.'), this.limits.totalMs);

      const full = new BridgeError('cancelled', 'The answer is longer than the bridge passes on.');
      const result = await this.engines[engine]
        .translate({
          model: request.model ?? '',
          system: request.system,
          user: request.user,
          signal: controller.signal,
          onActivity: touch,
          onText: (text) => {
            if (controller.signal.aborted || !text) return;
            const kept = text.slice(0, this.limits.outputChars - sent);
            sent += kept.length;
            for (const piece of splitText(kept)) this.send({ type: 'delta', id, text: piece });
            if (sent >= this.limits.outputChars) controller.abort(full);
          }
        })
        .catch((error) => {
          if (error === full) return { model: undefined, truncated: true };
          throw error;
        });
      // An answer that raced with a cancel is still a cancelled one.
      if (controller.signal.aborted && controller.signal.reason !== full) throw controller.signal.reason;
      this.send({ type: 'done', id, ...(result.model ? { model: result.model } : {}), truncated: result.truncated });
      this.log('translated', { engine, ms: Date.now() - started, input: request.user.length, output: sent });
    } catch (error) {
      // Ask again next time instead of repeating that everything is fine.
      this.#statuses.delete(engine);
      throw error;
    } finally {
      clearTimeout(idle);
      clearTimeout(total);
      this.#running.delete(id);
      release?.();
    }
  }

  /** The browser is gone: end every process, giving sessions a moment to be deleted. */
  async shutdown() {
    if (this.#closing) return;
    this.#closing = true;
    for (const controller of this.#running.values()) {
      controller.abort(new BridgeError('cancelled', 'The browser closed the connection.'));
    }
    const tidy = Promise.all(Object.values(this.engines).map((engine) => engine.stop().catch(() => {})));
    await Promise.race([tidy, new Promise((resolve) => setTimeout(resolve, 500))]);
    await killAll();
  }
}
