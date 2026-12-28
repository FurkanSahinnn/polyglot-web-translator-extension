import { abortable } from '../abort.js';
import { BridgeError, classifyFailure, unsafe } from '../errors.js';
import { ManagedProcess, run } from '../process.js';
import { Engine, interrupted, titleCase } from './engine.js';

/** Fast and cheap enough for text on a page, and part of every plan. */
const DEFAULT_MODEL = 'haiku';

/** Used when the CLI does not tell us its models. */
const ALIASES = [
  { value: 'haiku', label: 'Haiku' },
  { value: 'sonnet', label: 'Sonnet' },
  { value: 'opus', label: 'Opus' }
];

/**
 * Isolation shared by every start. `--bare` would be stricter but ignores the
 * subscription sign-in, and `--setting-sources ""` would drop an apiKeyHelper.
 *
 * `--tools ""` does not cover `@path` mentions: the CLI itself reads the named
 * file and adds it to the prompt, so a page could have pulled in private files.
 * The deny rule stops that, as do two of the variables in ISOLATED_ENV.
 */
const ISOLATED = [
  '--no-session-persistence',
  '--safe-mode',
  '--strict-mcp-config',
  '--tools', '',
  '--settings', '{"permissions":{"deny":["Read"]}}',
  '--disable-slash-commands'
];

const ISOLATED_ENV = {
  CLAUDE_CODE_DISABLE_ATTACHMENTS: '1',
  CLAUDE_CODE_DISABLE_FILE_MENTIONS: '1',
  CLAUDE_CODE_DISABLE_ENVIRONMENT_INFO: '1',
  // The default of ten retries hides a rejected sign-in or a used-up plan for minutes.
  CLAUDE_CODE_MAX_RETRIES: '2',
  DISABLE_AUTOUPDATER: '1'
};

const NEEDED_FLAGS = ['--safe-mode', '--strict-mcp-config', '--tools', '--no-session-persistence', '--effort'];

/** Claude Code: one `claude -p` process per translation. */
export class ClaudeEngine extends Engine {
  constructor(/** @type {import('./engine.js').Context} */ context) {
    super(context, 'claude-cli');
  }

  /** @param {import('../discovery.js').Cli} cli @param {string[]} args */
  start(cli, args) {
    const home = this.context.config.claude?.home;
    return this.launch(cli, args, { ...ISOLATED_ENV, ...(home ? { CLAUDE_CONFIG_DIR: home } : {}) });
  }

  /** @param {import('../discovery.js').Cli} cli */
  async check(cli) {
    const [help, auth] = await Promise.all([
      run(this.start(cli, ['--help'])),
      run(this.start(cli, ['auth', 'status']))
    ]);
    if (NEEDED_FLAGS.some((flag) => !help.stdout.includes(flag))) throw this.outdated();

    // The exit code is 1 when signed out, so only the JSON counts.
    let account;
    try {
      account = JSON.parse(auth.stdout);
    } catch {
      throw new BridgeError('cli-error', 'Claude Code did not report whether it is signed in.');
    }
    if (account.loggedIn !== true) {
      return { state: /** @type {const} */ ('signed-out'), detail: `Run: ${this.info.login}` };
    }
    return { state: /** @type {const} */ ('ready'), account: accountLabel(account) };
  }

  /** The CLI's own list, asked for without sending a prompt. */
  async models() {
    const cli = this.locate();
    const models = await this.#askModels(cli).catch(() => []);
    return { models: models.length ? models : ALIASES, defaultModel: DEFAULT_MODEL };
  }

  /** @param {import('../discovery.js').Cli} cli @returns {Promise<{ value: string, label: string }[]>} */
  async #askModels(cli) {
    /** @type {(models: { value: string, label: string }[]) => void} */
    let answer = () => {};
    const answered = new Promise((resolve) => (answer = resolve));
    const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', ...ISOLATED];
    const child = new ManagedProcess(this.start(cli, args), (line) => {
      const message = parse(line);
      if (message?.type !== 'control_response') return;
      const list = message.response?.response?.models;
      answer(
        (Array.isArray(list) ? list : [])
          .filter((item) => typeof item?.value === 'string' && item.value !== 'default')
          .map((item) => ({ value: item.value, label: String(item.displayName || item.value) }))
      );
    });
    child.write(`${JSON.stringify({ type: 'control_request', request_id: 'models', request: { subtype: 'initialize' } })}\n`);
    const timer = setTimeout(() => answer([]), 15_000);
    try {
      return /** @type {any} */ (await Promise.race([answered, child.closed.then(() => [])]));
    } finally {
      clearTimeout(timer);
      child.kill();
    }
  }

  /** @param {import('./engine.js').TranslateJob} job */
  async translate(job) {
    const cli = this.locate();
    const args = [
      '-p',
      '--output-format', 'stream-json',
      '--verbose',
      '--include-partial-messages',
      ...ISOLATED,
      '--model', job.model || DEFAULT_MODEL,
      '--effort', 'low',
      '--system-prompt', job.system
    ];

    /** @type {(result: import('./engine.js').TranslateResult) => void} */
    let succeed = () => {};
    /** @type {(error: Error) => void} */
    let fail = () => {};
    /** @type {Promise<import('./engine.js').TranslateResult>} */
    const outcome = new Promise((resolve, reject) => ((succeed = resolve), (fail = reject)));
    outcome.catch(() => {});

    const reader = new ClaudeStream(job, succeed, fail);
    const child = new ManagedProcess(this.start(cli, args), (line) => {
      job.onActivity();
      reader.read(parse(line));
    });
    child.endInput(job.user);
    child.closed.then(() => fail(this.#exitError(child)));
    try {
      return await abortable(outcome, job.signal);
    } finally {
      child.kill();
    }
  }

  /** @param {ManagedProcess} child */
  #exitError(child) {
    if (child.spawnError) {
      return new BridgeError('cli-missing', `Claude Code could not be started: ${child.spawnError.code}`);
    }
    if (/unknown option/i.test(child.stderr)) return this.outdated();
    return classifyFailure(child.stderr || `Claude Code stopped with code ${child.exitCode} and no answer.`);
  }
}

/** Follows the CLI's stream-json output. */
class ClaudeStream {
  verified = false;
  truncated = false;
  /** Whether text of a message that has not ended was passed on. */
  halfway = false;
  /** @type {string | undefined} */
  model;
  /** What the CLI calls the failure, e.g. `rate_limit`. */
  errorKind = '';

  /**
   * @param {import('./engine.js').TranslateJob} job
   * @param {(result: import('./engine.js').TranslateResult) => void} succeed
   * @param {(error: Error) => void} fail
   */
  constructor(job, succeed, fail) {
    this.job = job;
    this.succeed = succeed;
    this.fail = fail;
  }

  /** @param {any} message */
  read(message) {
    if (message?.type === 'system' && message.subtype === 'init') {
      const bare = [message.tools, message.mcp_servers ?? []].every((list) => Array.isArray(list) && list.length === 0);
      if (!bare) this.fail(unsafe('Claude Code started with tools although it was told not to.'));
      else this.verified = true;
      this.model = typeof message.model === 'string' ? message.model : undefined;
      return;
    }
    if (message?.type === 'stream_event') this.#event(message.event ?? {});
    else if (message?.type === 'assistant' && message.error) this.errorKind = String(message.error);
    else if (message?.type === 'result') this.#result(message);
  }

  /** @param {any} event One Anthropic Messages streaming event. */
  #event(event) {
    if (!this.verified) {
      this.fail(unsafe('Claude Code did not say which tools it has.'));
    } else if (event.type === 'content_block_start' && /tool_use/.test(event.content_block?.type ?? '')) {
      this.fail(unsafe('Claude Code tried to use a tool.'));
    } else if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
      this.halfway = true;
      this.job.onText(String(event.delta.text ?? ''));
    } else if (event.type === 'message_start') {
      if (this.halfway) this.fail(interrupted());
    } else if (event.type === 'message_delta') {
      this.halfway = false;
      this.truncated = event.delta?.stop_reason === 'max_tokens';
      if (event.delta?.stop_reason === 'refusal') {
        this.fail(new BridgeError('refused', 'The model declined to translate this text.'));
      }
    }
  }

  /** @param {any} result `subtype` says "success" even for a failed request; `is_error` does not lie. */
  #result(result) {
    if (result.is_error !== true && typeof result.num_turns === 'number' && result.num_turns > 0) {
      this.succeed({ model: this.model, truncated: this.truncated });
      return;
    }
    const text = String(result.result || result.errors?.[0] || 'Claude Code did not ask the model.');
    const failure = classifyFailure(text, result.api_error_status);
    const code = KIND_CODES[this.errorKind];
    this.fail(code ? new BridgeError(code, failure.message) : failure);
  }
}

/** @type {Record<string, import('../errors.js').ErrorCode>} */
const KIND_CODES = {
  authentication_failed: 'cli-signed-out',
  billing_error: 'rate-limited',
  rate_limit: 'rate-limited',
  model_not_found: 'model-unavailable'
};

/** @param {string} line @returns {any} */
function parse(line) {
  try {
    return JSON.parse(line);
  } catch {
    return undefined;
  }
}

/** @param {any} account */
function accountLabel(account) {
  if (typeof account.subscriptionType === 'string') return titleCase(account.subscriptionType);
  const methods = /** @type {Record<string, string>} */ ({ api_key: 'API key', api_key_helper: 'API key', third_party: 'Cloud provider' });
  const method = String(account.authMethod ?? '');
  return methods[method] ?? (method && method !== 'none' ? method : undefined);
}
