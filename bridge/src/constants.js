import { readFileSync } from 'node:fs';

/** Must match BRIDGE_HOST_NAME and BRIDGE_PROTOCOL_VERSION in src/shared/constants.ts. */
export const HOST_NAME = 'com.polyglot.bridge';
export const PROTOCOL_VERSION = 1;

/** @type {string} */
export const VERSION = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8')
).version;

/**
 * @typedef {'claude-cli' | 'codex-cli' | 'opencode-cli'} EngineId
 * @typedef {'claude' | 'codex' | 'opencode'} CliName
 */

/** @type {Record<EngineId, { cli: CliName, name: string, install: string, login: string, update: string }>} */
export const ENGINES = {
  'claude-cli': {
    cli: 'claude',
    name: 'Claude Code',
    install: 'npm install -g @anthropic-ai/claude-code',
    login: 'claude auth login',
    update: 'claude update'
  },
  'codex-cli': {
    cli: 'codex',
    name: 'Codex',
    install: 'npm install -g @openai/codex',
    login: 'codex login',
    update: 'npm install -g @openai/codex@latest'
  },
  'opencode-cli': {
    cli: 'opencode',
    name: 'OpenCode',
    install: 'npm install -g opencode-ai',
    login: 'opencode auth login',
    update: 'opencode upgrade'
  }
};

export const LIMITS = {
  /** Largest message accepted from the browser. */
  frameBytes: 4 * 1024 * 1024,
  userChars: 200_000,
  /** Reaches the CLI as one argument, and Windows caps a command line at 32k. */
  systemChars: 16_000,
  /**
   * UTF-16 units per delta. One unit is at most 6 bytes of JSON, so a message
   * stays under both the protocol's 256 KB and the browser's 1 MB.
   */
  deltaChars: 40_000,
  /** A translation longer than this is cut and reported as truncated. */
  outputChars: 2_000_000,
  concurrentPerEngine: 3,
  queuedPerEngine: 50,
  /** Longest silence from a CLI. Below the extension's own 90 s, so our reason arrives first. */
  idleMs: 80_000,
  totalMs: 5 * 60_000,
  statusCacheMs: 30_000,
  /** How long an unused codex or opencode server is kept. */
  serverIdleMs: 3 * 60_000,
  startMs: 25_000,
  /** SIGTERM to SIGKILL. Browsers give a host about two seconds after closing the pipe. */
  killGraceMs: 700
};
