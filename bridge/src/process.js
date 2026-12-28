import { spawn } from 'node:child_process';
import path from 'node:path';
import { StringDecoder } from 'node:string_decoder';
import { LIMITS } from './constants.js';

const windows = process.platform === 'win32';
const STDERR_TAIL = 4096;
/** How long output may still arrive after a process has ended. */
const DRAIN_MS = 500;
/** A single line longer than this is dropped; no CLI message we need comes close. */
const MAX_LINE = 8 * 1024 * 1024;

/** @type {Set<ManagedProcess>} */
const running = new Set();

/**
 * One CLI process and everything it starts.
 *
 * On Unix it leads its own process group, so npm wrappers and their children
 * are signalled together. Nothing ever goes through a shell.
 */
export class ManagedProcess {
  stderr = '';
  /** @type {number | null | undefined} Undefined while running. */
  exitCode;
  /** @type {NodeJS.ErrnoException | undefined} */
  spawnError;
  /** Resolves when the process is gone and its output has been read. */
  /** @type {Promise<void>} */
  closed;
  /** @type {NodeJS.Timeout | undefined} */
  #killTimer;
  #stopping = false;

  /**
   * @param {{ command: string, args: string[], cwd: string, env: Record<string, string | undefined>, owner?: object }} launch
   * @param {(line: string) => void} onLine Called for each complete line on stdout.
   */
  constructor(launch, onLine) {
    const child = spawn(launch.command, launch.args, {
      cwd: launch.cwd,
      env: launch.env,
      shell: false,
      detached: !windows,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe']
    });
    this.child = child;
    this.owner = launch.owner;
    running.add(this);

    child.stdin.on('error', () => {}); // The process may close its input first.
    child.stdout.on('error', () => {});
    child.stderr.on('error', () => {});
    readLines(child.stdout, onLine);
    const decoder = new StringDecoder('utf8');
    child.stderr.on('data', (chunk) => {
      this.stderr = (this.stderr + decoder.write(chunk)).slice(-STDERR_TAIL);
    });

    this.closed = new Promise((resolve) => {
      /** @type {NodeJS.Timeout | undefined} */
      let drainTimer;
      const finish = () => {
        clearTimeout(this.#killTimer);
        clearTimeout(drainTimer);
        running.delete(this);
        resolve();
      };
      child.once('error', (error) => {
        this.spawnError = error;
        if (child.pid === undefined) {
          this.exitCode = null;
          finish();
        }
      });
      child.once('exit', (code) => {
        this.exitCode = code;
        // Whatever it left behind goes too. This also closes pipes that a
        // grandchild inherited, which would otherwise delay 'close'.
        if (!windows) this.#signal('SIGKILL');
        // One that left the group can hold the pipes open for as long as it likes.
        drainTimer = setTimeout(() => {
          child.stdout.destroy();
          child.stderr.destroy();
          finish();
        }, DRAIN_MS);
      });
      child.once('close', finish);
    });
  }

  /** Whether it can still be given work. False as soon as it was told to stop. */
  get alive() {
    return this.exitCode === undefined && !this.#stopping;
  }

  /** @param {string} text */
  write(text) {
    if (this.alive && this.child.stdin.writable) this.child.stdin.write(text);
  }

  /** @param {string} [text] */
  endInput(text) {
    if (this.child.stdin.writable) this.child.stdin.end(text);
  }

  /** Ask the whole tree to stop, then insist. */
  kill() {
    if (!this.alive) return;
    this.#stopping = true;
    this.#signal('SIGTERM');
    this.#killTimer = setTimeout(() => this.#signal('SIGKILL'), LIMITS.killGraceMs);
  }

  /** @param {NodeJS.Signals} signal */
  #signal(signal) {
    if (this.child.pid !== undefined) signalTree(this.child.pid, signal);
  }
}

/** Stop everything `owner` started. Resolves once it is gone, or after a second and a half. */
export async function killAll(/** @type {object} */ owner) {
  const all = [...running].filter((item) => item.owner === owner);
  all.forEach((item) => item.kill());
  await Promise.race([
    Promise.all(all.map((item) => item.closed)),
    new Promise((resolve) => setTimeout(resolve, 1500))
  ]);
}

/** @param {number} pid @param {NodeJS.Signals} signal */
export function signalTree(pid, signal) {
  if (windows) {
    // Windows has no polite signal for a process without a window.
    const taskkill = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe');
    spawn(taskkill, ['/PID', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }).on(
      'error',
      () => {
        try {
          process.kill(pid);
        } catch {
          // Already gone.
        }
      }
    );
    return;
  }
  try {
    process.kill(-pid, signal);
  } catch {
    // Already gone.
  }
}

/** @param {import('node:stream').Readable} stream @param {(line: string) => void} onLine */
export function readLines(stream, onLine) {
  const decoder = new StringDecoder('utf8');
  let pending = '';
  let skipping = false;
  stream.on('data', (chunk) => {
    const parts = decoder.write(chunk).split('\n');
    for (let i = 0; i < parts.length; i++) {
      pending += parts[i];
      if (pending.length > MAX_LINE) {
        pending = '';
        skipping = true;
      }
      if (i === parts.length - 1) break;
      const line = pending.endsWith('\r') ? pending.slice(0, -1) : pending;
      pending = '';
      if (skipping) skipping = false;
      else if (line) onLine(line);
    }
  });
  stream.on('end', () => {
    if (pending && !skipping) onLine(pending);
  });
}

/**
 * Run a short command to completion.
 *
 * @param {{ command: string, args: string[], cwd: string, env: Record<string, string | undefined>, owner?: object }} launch
 * @returns {Promise<{ code: number | null, stdout: string, stderr: string, timedOut: boolean, error?: NodeJS.ErrnoException }>}
 */
export async function run(launch, timeoutMs = 15_000) {
  let stdout = '';
  let timedOut = false;
  const child = new ManagedProcess(launch, (line) => {
    if (stdout.length < 1024 * 1024) stdout += `${line}\n`;
  });
  child.endInput();
  const timer = setTimeout(() => {
    timedOut = true;
    child.kill();
  }, timeoutMs);
  await child.closed;
  clearTimeout(timer);
  return { code: child.exitCode ?? null, stdout, stderr: child.stderr, timedOut, error: child.spawnError };
}
