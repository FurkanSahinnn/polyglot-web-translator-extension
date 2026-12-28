/**
 * Runs a server that would not notice its owner is gone.
 *
 *   node guard.js <command> [args...]
 *
 * `opencode serve` ignores its stdin, so if the browser kills the host outright
 * the server would stay behind. This process holds the other end of the pipe
 * and stops the server as soon as the pipe closes.
 */

import { spawn } from 'node:child_process';
import { LIMITS } from './constants.js';
import { signalTree } from './process.js';

const [command, ...args] = process.argv.slice(2);
const windows = process.platform === 'win32';

const child = spawn(command, args, {
  shell: false,
  windowsHide: true,
  stdio: ['ignore', 'inherit', 'inherit']
});
child.on('error', (error) => {
  console.error(error.message);
  process.exit(127);
});
child.on('exit', (code) => process.exit(code ?? 1));

let stopping = false;
function stop() {
  if (stopping || child.pid === undefined) return;
  stopping = true;
  if (windows) {
    signalTree(child.pid, 'SIGKILL');
    return;
  }
  // We lead the process group, so this reaches the server and its children.
  signalTree(process.pid, 'SIGTERM');
  setTimeout(() => signalTree(process.pid, 'SIGKILL'), LIMITS.killGraceMs);
}

process.on('SIGTERM', stop);
process.stdin.on('end', stop).on('close', stop).on('error', stop);
process.stdin.resume();
