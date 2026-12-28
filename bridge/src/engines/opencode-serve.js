import { randomBytes } from 'node:crypto';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { abortable } from '../abort.js';
import { LIMITS } from '../constants.js';
import { BridgeError, classifyFailure, unsafe } from '../errors.js';
import { ManagedProcess, readLines } from '../process.js';
import { WarmPool } from '../warm.js';
import { interrupted } from './engine.js';
import { AGENT, LEFTOVER_MS, mcpNames } from './opencode-shared.js';

const USAGE = /unknown (?:argument|option)|^ +--\w.*\[(?:string|number|boolean)\]/im;
const GUARD = fileURLToPath(new URL('../guard.js', import.meta.url));

/** A private `opencode serve`: loopback only, random port and password. */
class ServeProcess {
  password = randomBytes(24).toString('base64url');
  port = 0;
  /** What it printed first. */
  greeting = '';
  /** @type {Map<string, (event: any) => void>} By session id. */
  sessions = new Map();

  /** @param {import('../discovery.js').Cli} cli @param {import('./opencode.js').OpencodeEngine} engine @param {string[]} mcp */
  constructor(cli, engine, mcp) {
    this.engine = engine;
    const config = {
      share: 'disabled',
      autoupdate: false,
      snapshot: false,
      default_agent: AGENT,
      agent: {
        // The real instructions come with each prompt; see translate().
        [AGENT]: {
          mode: 'primary',
          description: 'Polyglot translation',
          prompt: 'You are a translation engine.',
          permission: { '*': 'deny' }
        },
        build: { disable: true },
        plan: { disable: true },
        // Would spend a model call on naming a session we delete.
        title: { disable: true }
      },
      mcp: Object.fromEntries(mcp.map((name) => [name, { enabled: false }]))
    };
    const launch = engine.launch(cli, ['serve', '--pure', '--hostname', '127.0.0.1', '--port', '0'], {
      ...engine.environment(config, 1),
      OPENCODE_SERVER_USERNAME: 'opencode',
      OPENCODE_SERVER_PASSWORD: this.password
    });
    /** @type {(port: number) => void} */
    let listening = () => {};
    /** @type {Promise<number>} */
    this.listening = new Promise((resolve) => (listening = resolve));
    this.process = new ManagedProcess(
      { ...launch, command: process.execPath, args: [GUARD, launch.command, ...launch.args] },
      (line) => {
        if (this.greeting.length < 10_000) this.greeting += `${line}\n`;
        const port = /http:\/\/127\.0\.0\.1:(\d+)/.exec(line)?.[1];
        if (port) listening(Number(port));
      }
    );
  }

  get alive() {
    return this.process.alive;
  }

  /** Take the sessions of unfinished translations along. */
  async stop() {
    await Promise.all([...this.sessions.keys()].map((id) => this.dropSession(id)));
    this.process.kill();
  }

  /** @param {string} id */
  async dropSession(id) {
    if (this.alive && this.port) await this.call('DELETE', sessionPath(id), undefined, 2000).catch(() => {});
  }

  exitError() {
    const failure = classifyFailure(this.process.stderr.trim());
    return new BridgeError(failure.code, `OpenCode stopped unexpectedly. ${this.process.stderr ? failure.message : ''}`.trim());
  }

  async open() {
    /** @type {NodeJS.Timeout | undefined} */
    let timer;
    try {
      this.port = await Promise.race([
        this.listening,
        this.process.closed.then(() => {
          // Versions before `--pure` answer it with their usage.
          throw USAGE.test(this.greeting + this.process.stderr) ? this.engine.outdated() : this.exitError();
        }),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new BridgeError('timeout', 'OpenCode did not start in time.')), LIMITS.startMs);
        })
      ]);
      return this;
    } catch (error) {
      this.process.kill();
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * @param {string} method @param {string} path @param {unknown} [body]
   * @returns {Promise<any>}
   */
  call(method, path, body, timeoutMs = LIMITS.startMs) {
    return new Promise((resolve, reject) => {
      const request = this.#request(method, path, (response) => {
        let text = '';
        response.setEncoding('utf8').on('data', (chunk) => (text += chunk));
        response.on('error', reject).on('end', () => {
          let value;
          try {
            value = JSON.parse(text);
          } catch {
            // 204 and `true` style answers carry nothing we need.
          }
          const status = response.statusCode ?? 0;
          if (status >= 200 && status < 300) resolve(value);
          else reject(classifyFailure(value?.data?.message ?? value?.message ?? `OpenCode refused "${path}" (${status}).`));
        });
      });
      request.setTimeout(timeoutMs, () => request.destroy(new BridgeError('timeout', 'OpenCode did not answer in time.')));
      request.on('error', (error) => reject(error instanceof BridgeError || this.alive ? error : this.exitError()));
      request.end(body === undefined ? undefined : JSON.stringify(body));
    });
  }

  /** Follow the event stream for as long as the server lives. */
  listen() {
    return new Promise((resolve, reject) => {
      const lost = () => {
        this.process.kill();
        for (const receive of this.sessions.values()) receive({ type: 'polyglot.lost' });
      };
      const request = this.#request('GET', '/event', (response) => {
        if (response.statusCode !== 200) {
          reject(new BridgeError('cli-error', `OpenCode refused its event stream (${response.statusCode}).`));
          return;
        }
        resolve(undefined);
        readLines(response, (line) => {
          if (!line.startsWith('data:')) return;
          let event;
          try {
            event = JSON.parse(line.slice(5));
          } catch {
            return;
          }
          const about = event.properties ?? {};
          const id = about.sessionID ?? about.info?.sessionID ?? about.part?.sessionID;
          this.sessions.get(id)?.(event);
        });
        response.on('error', lost).on('close', lost);
      });
      request.on('error', (error) => (reject(error), lost()));
      request.end();
    });
  }

  /** @param {string} method @param {string} path @param {(response: http.IncomingMessage) => void} onResponse */
  #request(method, path, onResponse) {
    return http.request(
      {
        host: '127.0.0.1',
        port: this.port,
        method,
        path,
        agent: false,
        auth: `opencode:${this.password}`,
        headers: { 'content-type': 'application/json' }
      },
      onResponse
    );
  }
}

const sessionPath = (/** @type {string} */ id) => `/session/${encodeURIComponent(id)}`;

/** OpenCode 1.x. */
export class OpencodeServe {
  /** @type {string[] | undefined} */
  #mcp;

  /** @param {import('./opencode.js').OpencodeEngine} engine */
  constructor(engine) {
    this.engine = engine;
    /** @type {WarmPool<ServeProcess>} */
    this.pool = new WarmPool(() => this.#start());
  }

  async #start() {
    const cli = this.engine.locate();
    let server = await new ServeProcess(cli, this.engine, this.#mcp ?? []).open();
    try {
      // MCP servers start with the first prompt, so there is time to look
      // for them and, if there are any, begin again without them.
      const mcp = mcpNames((await server.call('GET', '/config')).mcp);
      if (mcp.some((name) => !this.#mcp?.includes(name))) {
        this.#mcp = mcp;
        server.process.kill();
        await server.process.closed;
        server = await new ServeProcess(cli, this.engine, mcp).open();
      }
      const agents = await server.call('GET', '/agent');
      const agent = (Array.isArray(agents) ? agents : []).find((item) => item.name === AGENT);
      if (!agent || !deniesEverything(agent.permission)) {
        throw new BridgeError('cli-unsafe', 'OpenCode did not accept an agent without tools.');
      }
      await server.listen();
      this.#dropLeftovers(server).catch(() => {});
      return server;
    } catch (error) {
      server.process.kill();
      throw error;
    }
  }

  /** @param {ServeProcess} server */
  async #dropLeftovers(server) {
    const own = this.engine.context.files.work;
    const sessions = await server.call('GET', `/session?directory=${encodeURIComponent(own)}`);
    for (const session of Array.isArray(sessions) ? sessions : []) {
      if (session.directory === own && Date.now() - (session.time?.updated ?? Infinity) > LEFTOVER_MS) {
        await server.dropSession(session.id);
      }
    }
  }

  /** @returns {Promise<import('./engine.js').ModelList>} */
  async models() {
    return this.pool.use('', async (server) => {
      const [{ providers }, config] = await Promise.all([
        server.call('GET', '/config/providers'),
        server.call('GET', '/config')
      ]);
      const models = (Array.isArray(providers) ? providers : []).flatMap((provider) =>
        Object.entries(provider.models ?? {}).map(([id, model]) => ({
          value: `${provider.id}/${id}`,
          label: `${provider.name ?? provider.id} / ${/** @type {any} */ (model)?.name ?? id}`
        }))
      );
      return { models, defaultModel: typeof config.model === 'string' ? config.model : undefined };
    });
  }

  /** @param {import('./engine.js').TranslateJob} job */
  async translate(job) {
    return this.pool.use('', async (server) => {
      const opening = server.call('POST', '/session', { title: 'Polyglot' });
      const session = await abortable(opening, job.signal).catch((error) => {
        opening.then(({ id }) => server.dropSession(id), () => {});
        throw error;
      });
      const url = sessionPath(session.id);
      let running = false;
      try {
        /** @type {Promise<import('./engine.js').TranslateResult>} */
        const answer = new Promise((resolve, reject) => {
          server.sessions.set(session.id, followSession(job, resolve, reject));
        });
        answer.catch(() => {});
        const slash = job.model.indexOf('/');
        if (job.model && slash < 1) {
          throw new BridgeError('model-unavailable', `OpenCode models look like "provider/model", not "${job.model}".`);
        }
        running = true;
        await abortable(
          server.call('POST', `${url}/prompt_async`, {
            agent: AGENT,
            // Appended to the agent's own prompt as it is, without expansion.
            system: job.system,
            ...(job.model ? { model: { providerID: job.model.slice(0, slash), modelID: job.model.slice(slash + 1) } } : {}),
            parts: [{ type: 'text', text: job.user }]
          }),
          job.signal
        );
        const result = await abortable(answer, job.signal);
        running = false;
        return result;
      } finally {
        // Deleting alone would let the model finish its answer first.
        if (running && server.alive) {
          await server.call('POST', `${url}/abort`, {}, 2000).catch(() => this.pool.retireServer(server));
        }
        await server.dropSession(session.id);
        server.sessions.delete(session.id);
      }
    }, job.signal);
  }

  refresh() {
    this.pool.retire();
  }

  async stop() {
    await this.pool.stop();
  }
}

/**
 * Turn a session's events into text and one outcome.
 *
 * @param {import('./engine.js').TranslateJob} job
 * @param {(result: import('./engine.js').TranslateResult) => void} succeed
 * @param {(error: Error) => void} fail
 */
function followSession(job, succeed, fail) {
  /** Text parts of the answer, as opposed to the prompt and the reasoning. */
  const answerParts = new Set();
  let assistant = '';
  /** @type {string | undefined} */
  let model;
  let truncated = false;
  let answering = false;

  return (/** @type {any} */ event) => {
    job.onActivity();
    const about = event.properties ?? {};
    switch (event.type) {
      case 'message.updated': {
        const info = about.info ?? {};
        if (info.role !== 'assistant') return;
        assistant = info.id;
        model = info.providerID && info.modelID ? `${info.providerID}/${info.modelID}` : model;
        truncated = info.finish === 'length';
        if (info.error) fail(sessionFailure(info.error));
        return;
      }
      case 'message.part.updated': {
        const part = about.part ?? {};
        if (part.type === 'tool') fail(unsafe('OpenCode tried to use a tool.'));
        if (part.type === 'text' && part.messageID === assistant) answerParts.add(part.id);
        return;
      }
      case 'message.part.delta':
        if (about.field === 'text' && answerParts.has(about.partID)) {
          answering = true;
          job.onText(String(about.delta ?? ''));
        }
        return;
      case 'session.error':
        fail(sessionFailure(about.error));
        return;
      case 'session.status':
        if (about.status?.type !== 'retry') return;
        // It would go on for as long as the provider refuses.
        if (answering) fail(interrupted());
        else if (about.status.attempt >= 2) fail(classifyFailure(about.status.message));
        return;
      case 'session.idle':
        succeed({ model, truncated });
        return;
      case 'polyglot.lost':
        fail(new BridgeError('cli-error', 'OpenCode stopped unexpectedly.'));
        return;
      default:
        if (/^(?:permission|question)\./.test(event.type)) fail(unsafe('OpenCode asked to use a tool.'));
    }
  };
}

/** @param {any} error */
function sessionFailure(error) {
  if (error?.name === 'ProviderAuthError') return new BridgeError('cli-signed-out', classifyFailure(error.data?.message).message);
  // An unknown model comes with a stack trace.
  return classifyFailure(String(error?.data?.message ?? error?.name ?? '').split('\n')[0], error?.data?.statusCode);
}

/**
 * The last matching rule wins, so nothing after a blanket deny may allow a
 * tool. OpenCode itself appends its output folder, which no tool can reach.
 *
 * @param {any} rules
 */
export function deniesEverything(rules) {
  if (!Array.isArray(rules)) return false;
  const deny = rules.findLastIndex((rule) => rule.permission === '*' && rule.pattern === '*' && rule.action === 'deny');
  return deny >= 0 && rules.slice(deny + 1).every((rule) => rule.action === 'deny' || rule.permission === 'external_directory');
}
