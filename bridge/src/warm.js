import { abortable } from './abort.js';
import { LIMITS } from './constants.js';
import { BridgeError } from './errors.js';

/**
 * Keeps an expensive server process between requests and lets it go when it has
 * not been used for a while.
 *
 * @template {{ alive: boolean, stop: () => void | Promise<void> }} T
 */
export class WarmPool {
  /** @type {Map<string, { server: Promise<T>, users: number, usedAt: number, timer?: NodeJS.Timeout }>} */
  #entries = new Map();

  /**
   * @param {(key: string) => Promise<T>} start
   * @param {number} [max] How many different servers may wait idle at once.
   */
  constructor(start, max = 1, idleMs = LIMITS.serverIdleMs) {
    this.start = start;
    this.max = max;
    this.idleMs = idleMs;
  }

  /**
   * Run `job` on the server for `key`, starting it if needed.
   *
   * @template R
   * @param {string} key @param {(server: T) => Promise<R>} job
   * @param {AbortSignal} [signal] Ends the wait for a server that is still starting.
   * @returns {Promise<R>}
   */
  async use(key, job, signal) {
    let entry = this.#entries.get(key);
    const reused = entry !== undefined;
    if (!entry) {
      entry = { server: this.start(key), users: 0, usedAt: Date.now() };
      this.#entries.set(key, entry);
    }
    clearTimeout(entry.timer);
    entry.users++;
    try {
      const started = entry.server.catch((error) => {
        this.#forget(key, entry);
        throw error;
      });
      const server = await (signal ? abortable(started, signal) : started);
      if (!server.alive) {
        this.#forget(key, entry);
        if (!reused) throw new BridgeError('cli-error', 'The tool stopped right after starting.');
        return await this.use(key, job, signal); // It died while idle.
      }
      return await job(server);
    } finally {
      entry.users--;
      entry.usedAt = Date.now();
      this.#settle(key, entry);
    }
  }

  /** Any key that is already running, to answer a question that suits every server. */
  anyKey() {
    return this.#entries.keys().next().value;
  }

  /** Forget one server, which no longer behaves. @param {T} server */
  async retireServer(server) {
    for (const [key, entry] of [...this.#entries]) {
      if ((await entry.server.catch(() => undefined)) !== server) continue;
      this.#forget(key, entry);
      this.#settle(key, entry);
    }
  }

  /** Forget the current servers: new work gets fresh ones, running work may finish. */
  retire() {
    for (const [key, entry] of [...this.#entries]) {
      this.#entries.delete(key);
      this.#settle(key, entry);
    }
  }

  /** Give every server the chance to clean up after itself. */
  async stop() {
    const entries = [...this.#entries.values()];
    this.#entries.clear();
    await Promise.all(
      entries.map(async (entry) => {
        clearTimeout(entry.timer);
        await Promise.resolve(entry.server).then((server) => server.stop()).catch(() => {});
      })
    );
  }

  /** @param {string} key @param {unknown} entry */
  #forget(key, entry) {
    if (this.#entries.get(key) === entry) this.#entries.delete(key);
  }

  /** @param {string} key @param {{ server: Promise<T>, users: number, usedAt: number, timer?: NodeJS.Timeout }} entry */
  #settle(key, entry) {
    if (entry.users > 0) return;
    const release = () => {
      this.#forget(key, entry);
      entry.server.then((server) => server.stop()).catch(() => {});
    };
    clearTimeout(entry.timer);
    if (this.#entries.get(key) !== entry) {
      release();
      return;
    }
    entry.timer = setTimeout(release, this.idleMs);
    const idle = [...this.#entries.entries()].filter(([, other]) => other.users === 0);
    if (idle.length > this.max) {
      const [oldKey, oldest] = idle.sort((a, b) => a[1].usedAt - b[1].usedAt)[0];
      this.#entries.delete(oldKey);
      this.#settle(oldKey, oldest);
    }
  }
}
