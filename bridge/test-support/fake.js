import { spawn } from 'node:child_process';
import { appendFileSync } from 'node:fs';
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

/** What a translation of `text` looks like, in pieces. */
export const translated = (/** @type {string} */ text) =>
  mode === 'huge' ? Array(30).fill('x'.repeat(100_000)) : ['<', text, '>'];

/** A process of its own that ignores polite requests to stop. */
export function startGrandchild() {
  const child = spawn(
    process.execPath,
    ['-e', "process.on('SIGTERM', () => {}); setInterval(() => {}, 1000); console.log('up')"],
    { stdio: ['ignore', 'pipe', 'ignore'] }
  );
  child.stdout.once('data', () => record({ grandchild: child.pid }));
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
