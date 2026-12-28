import { spawn } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

/**
 * Shared by the stand-ins for the real CLIs. `FAKE_MODE` picks what goes wrong
 * and `FAKE_LOG` names a file that records how they were called.
 */
export const mode = process.env.FAKE_MODE ?? '';
export const args = process.argv.slice(2);
export const record = (/** @type {object} */ entry) =>
  process.env.FAKE_LOG && appendFileSync(process.env.FAKE_LOG, `${JSON.stringify(entry)}\n`);
export const print = (/** @type {unknown} */ value) => process.stdout.write(`${JSON.stringify(value)}\n`);
export const forever = () => setInterval(() => {}, 1000);

/** What a translation of `prompt` looks like, in pieces. */
export const translated = (/** @type {string} */ prompt) => {
  if (mode === 'huge') return Array(30).fill('x'.repeat(100_000));
  if (mode === 'empty') return [' \n'];
  return ['<', prompt.replace(/^Request:\n\n/, ''), '>'];
};

/** A process of its own that ignores polite requests to stop. */
export function startGrandchild() {
  const child = spawn(
    process.execPath,
    ['-e', "process.on('SIGTERM', () => {}); setInterval(() => {}, 1000); console.log('up')"],
    { stdio: ['ignore', 'pipe', 'ignore'] }
  );
  child.stdout.once('data', () => record({ grandchild: child.pid }));
}

/** A process that left our group and keeps our output open for ten seconds. */
export function startEscapee() {
  const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 10000)'], {
    // Windows does not delete a folder that a process is working in.
    cwd: path.dirname(process.execPath),
    detached: true,
    stdio: ['ignore', 'inherit', 'inherit']
  });
  child.unref();
}

/** @param {(message: any) => void} receive */
export function onJsonLine(receive) {
  readline.createInterface(process.stdin).on('line', (line) => receive(JSON.parse(line)));
}

export async function readStdin() {
  let text = '';
  for await (const chunk of process.stdin.setEncoding('utf8')) text += chunk;
  return text;
}
