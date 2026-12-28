import { LIMITS } from './constants.js';
import { BridgeError, classifyFailure, cleanDetail } from './errors.js';
import { ManagedProcess } from './process.js';

/** An error answer from the other side, with whatever it attached. */
export class RpcError extends Error {
  /** @param {{ code?: number, message?: string, data?: any }} error */
  constructor(error) {
    super(cleanDetail(error?.message ?? 'Unknown error'));
    this.code = error?.code;
    this.data = error?.data;
  }
}

/**
 * JSON-RPC over a process's stdin and stdout, one message per line. Spoken by
 * `codex app-server` and `opencode acp`.
 */
export class RpcProcess {
  #lastId = 0;
  /** @type {Map<number, { resolve: (result: any) => void, reject: (error: Error) => void }>} */
  #waiting = new Map();

  /**
   * @param {{ command: string, args: string[], cwd: string, env: Record<string, string | undefined> }} launch
   * @param {{
   *   name: string,
   *   envelope?: Record<string, unknown>,
   *   onNotification: (method: string, params: any) => void,
   *   onRequest: (method: string, params: any) => { result: unknown } | { error: { code: number, message: string } }
   * }} options `onRequest` answers what the CLI asks of us, which is always a refusal.
   */
  constructor(launch, options) {
    this.options = options;
    this.process = new ManagedProcess(launch, (line) => this.#receive(line));
    /** @type {Promise<void>} */
    this.closed = this.process.closed.then(() => {
      const reason = this.exitError();
      const waiting = [...this.#waiting.values()];
      this.#waiting.clear();
      waiting.forEach((call) => call.reject(reason));
    });
  }

  get alive() {
    return this.process.alive;
  }

  exitError() {
    const { spawnError, stderr } = this.process;
    if (spawnError) return new BridgeError('cli-missing', `${this.options.name} could not be started: ${spawnError.code ?? spawnError.message}`);
    const failure = classifyFailure(stderr.trim().split('\n').pop() ?? '');
    return new BridgeError(failure.code, `${this.options.name} stopped unexpectedly. ${stderr ? failure.message : ''}`.trim());
  }

  /**
   * @param {string} method @param {unknown} params
   * @returns {Promise<any>}
   */
  request(method, params, timeoutMs = LIMITS.startMs) {
    if (!this.alive) return Promise.reject(this.exitError());
    const id = ++this.#lastId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#waiting.delete(id);
        reject(new BridgeError('timeout', `${this.options.name} did not answer "${method}" in time.`));
      }, timeoutMs);
      this.#waiting.set(id, {
        resolve: (result) => (clearTimeout(timer), resolve(result)),
        reject: (error) => (clearTimeout(timer), reject(error))
      });
      this.#send({ id, method, params });
    });
  }

  /** @param {string} method @param {unknown} [params] */
  notify(method, params) {
    this.#send(params === undefined ? { method } : { method, params });
  }

  kill() {
    this.process.kill();
  }

  /** @param {Record<string, unknown>} message */
  #send(message) {
    this.process.write(`${JSON.stringify({ ...this.options.envelope, ...message })}\n`);
  }

  /** @param {string} line */
  #receive(line) {
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      return; // Some versions print notices before the protocol starts.
    }
    if (message === null || typeof message !== 'object') return;
    if (typeof message.method === 'string') {
      if (message.id === undefined) this.options.onNotification(message.method, message.params ?? {});
      else this.#send({ id: message.id, ...this.options.onRequest(message.method, message.params ?? {}) });
      return;
    }
    const call = this.#waiting.get(message.id);
    if (!call) return;
    this.#waiting.delete(message.id);
    if (message.error) call.reject(new RpcError(message.error));
    else call.resolve(message.result ?? {});
  }
}
