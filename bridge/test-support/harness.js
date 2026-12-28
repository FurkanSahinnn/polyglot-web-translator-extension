import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEngines, Host } from '../src/host.js';
import { layout } from '../src/paths.js';

/** The engines as the tests see them: OpenCode counts twice. */
export const VARIANTS = /** @type {const} */ ({
  claude: { engine: 'claude-cli', cli: 'claude' },
  codex: { engine: 'codex-cli', cli: 'codex' },
  'opencode 1': { engine: 'opencode-cli', cli: 'opencode', version: '1.19.6' },
  'opencode 2': { engine: 'opencode-cli', cli: 'opencode', version: '2.6.7' }
});
/** @typedef {keyof typeof VARIANTS} Variant */

export const fakeCli = (/** @type {string} */ cli) => fileURLToPath(new URL(`./fake-${cli}.js`, import.meta.url));

/** @param {import('node:test').TestContext} t */
export function tempDir(t) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'polyglot bridge ')));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));
  return dir;
}

/** What the fake CLI wrote to its log. @param {string} file @returns {any[]} */
export function readCalls(file) {
  return existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)) : [];
}

/**
 * A host in this process, talking to a fake CLI.
 *
 * @param {import('node:test').TestContext} t @param {Variant} variant
 * @param {{ mode?: string, limits?: object, config?: object, env?: Record<string, string> }} [options]
 */
export async function startHost(t, variant, { mode = '', limits, config, env } = {}) {
  const { engine, cli, ...rest } = VARIANTS[variant];
  /** @type {Host | undefined} */
  let host;
  // Before the folder is registered for removal, which then comes second.
  t.after(() => host?.shutdown());
  const root = tempDir(t);
  const file = path.join(root, 'calls.jsonl');
  /** @type {any[]} */
  const replies = [];
  /** @type {Set<() => void>} */
  const watchers = new Set();
  host = new Host({
    engines: createEngines({
      sys: {
        platform: process.platform,
        env: { ...process.env, FAKE_MODE: mode, FAKE_LOG: file, FAKE_VERSION: 'version' in rest ? rest.version : '', ...env },
        home: root,
        execPath: process.execPath
      },
      files: layout(path.join(root, 'data')),
      config: { [cli]: { path: fakeCli(cli) }, ...config },
      install: { chromiumIds: [], firefoxIds: [] },
      log: () => {}
    }),
    send: (reply) => {
      replies.push(reply);
      watchers.forEach((check) => check());
    },
    log: () => {},
    limits
  });

  /** Wait for a reply. @param {(reply: any) => boolean} matches @returns {Promise<any>} */
  const next = (matches) =>
    new Promise((resolve) => {
      const check = () => {
        const reply = replies.find(matches);
        if (!reply) return;
        watchers.delete(check);
        resolve(reply);
      };
      watchers.add(check);
      check();
    });
  let lastId = 0;
  /** @param {object} request @returns {Promise<any>} The final reply, with all text. */
  const ask = async (request) => {
    const id = `t${++lastId}`;
    void host?.handle({ id, ...request });
    const reply = await next((item) => item.id === id && item.type !== 'delta');
    return { ...reply, text: textOf(id) };
  };
  const textOf = (/** @type {string} */ id) =>
    replies.filter((item) => item.id === id && item.type === 'delta').map((item) => item.text).join('');

  await ask({ type: 'hello', protocol: 1, extensionVersion: '2.0.0' });
  return {
    host: /** @type {Host} */ (host),
    root,
    replies,
    next,
    ask,
    calls: () => readCalls(file),
    translate: (user = 'Hello', extra = {}) => ask({ type: 'translate', engine, system: 'Translate to Turkish.', user, ...extra }),
    status: (refresh = false) => ask({ type: 'status', engine, refresh }).then((reply) => reply.status),
    models: () => ask({ type: 'models', engine })
  };
}

/** @param {() => boolean} condition */
export async function until(condition, timeoutMs = 10_000) {
  const end = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() > end) throw new Error(`Never happened: ${condition}`);
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

export function isRunning(/** @type {number} */ pid) {
  try {
    process.kill(pid, 0);
  } catch {
    return false;
  }
  // A container without an init process keeps the dead around as zombies.
  if (process.platform !== 'linux') return true;
  try {
    return !/^\d+ \(.*\) Z/s.test(readFileSync(`/proc/${pid}/stat`, 'utf8'));
  } catch {
    return false;
  }
}
