import { execFile } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { INSTALLER, ROOT } from './paths';

const TOOLS = ['claude', 'codex', 'opencode'] as const;
export type Tool = (typeof TOOLS)[number];

/** What a stand-in for a CLI wrote down about one of its runs. */
export interface ToolCall {
  pid?: number;
  args?: string[];
  user?: string;
}

/**
 * Somebody's computer: a home folder with three AI tools in it, none of them real.
 *
 * The tools are thin programs around `bridge/test-support/`, so that a test can
 * change how one behaves, or uninstall it, while the browser is running.
 */
export class Computer {
  readonly home = realpathSync(mkdtempSync(path.join(tmpdir(), 'polyglot e2e ')));

  constructor() {
    mkdirSync(path.join(this.home, 'bin'));
    for (const tool of TOOLS) this.#writeTool(tool);
  }

  /** The browser looks for the bridge in its own profile folder. */
  get profile(): string {
    return process.platform === 'darwin'
      ? path.join(this.home, 'Library', 'Application Support', 'Chromium')
      : path.join(this.home, '.config', 'chromium');
  }

  /** What a program started from the desktop gets, which is not much. */
  get desktopEnv(): Record<string, string> {
    const { DISPLAY, WAYLAND_DISPLAY, XAUTHORITY, XDG_RUNTIME_DIR } = process.env;
    return Object.fromEntries(
      Object.entries({
        HOME: this.home,
        PATH: '/usr/bin:/bin',
        LANG: 'en_US.UTF-8',
        // The Chromium of some containers starts in a home folder of its own without this.
        CHROMIUM_KEEP_HOME: '1',
        DISPLAY,
        WAYLAND_DISPLAY,
        XAUTHORITY,
        XDG_RUNTIME_DIR
      }).filter((entry): entry is [string, string] => entry[1] !== undefined)
    );
  }

  /** Run the bridge's real installer the way a user does in a terminal. */
  async bridge(...args: string[]): Promise<string> {
    const env = { ...this.desktopEnv, PATH: `${path.join(this.home, 'bin')}:/usr/bin:/bin` };
    const { stdout } = await promisify(execFile)(process.execPath, [INSTALLER, ...args], { env });
    return stdout;
  }

  /**
   * Install the bridge. The tools' paths are set by hand, because otherwise a
   * missing one would be looked for all over the real computer.
   */
  async installBridge(extensionId: string): Promise<void> {
    await this.pinTools();
    await this.bridge('install', '--extension-id', extensionId);
  }

  async pinTools(): Promise<void> {
    for (const tool of TOOLS) await this.bridge('config', 'set', `${tool}.path`, this.#program(tool));
  }

  /** How the tool goes wrong from now on; see `bridge/test-support/`. */
  setMode(tool: Tool, mode: string): void {
    writeFileSync(path.join(this.home, `${tool}.mode`), mode);
  }

  uninstall(tool: Tool): void {
    rmSync(this.#program(tool));
  }

  calls(tool: Tool): ToolCall[] {
    const file = this.#log(tool);
    if (!existsSync(file)) return [];
    return readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  }

  /** Every text a tool was asked to translate. */
  textsSentTo(tool: 'claude'): string[] {
    return this.calls(tool).flatMap(({ user }) => (user === undefined ? [] : [user]));
  }

  dispose(): void {
    rmSync(this.home, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }

  #program(tool: Tool): string {
    return path.join(this.home, 'bin', tool);
  }

  #log(tool: Tool): string {
    return path.join(this.home, `${tool}.log`);
  }

  #writeTool(tool: Tool): void {
    const standIn = pathToFileURL(path.join(ROOT, 'bridge', 'test-support', `fake-${tool}.js`));
    const mode = path.join(this.home, `${tool}.mode`);
    this.setMode(tool, '');
    writeFileSync(
      this.#program(tool),
      `#!/usr/bin/env node
const fs = require('node:fs');
process.env.FAKE_MODE = fs.readFileSync(${JSON.stringify(mode)}, 'utf8');
process.env.FAKE_LOG = ${JSON.stringify(this.#log(tool))};
process.env.FAKE_VERSION = '1.19.6';
fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify({ pid: process.pid, args: process.argv.slice(2) }) + '\\n');
import(${JSON.stringify(standIn.href)});
`
    );
    chmodSync(this.#program(tool), 0o755);
  }
}
