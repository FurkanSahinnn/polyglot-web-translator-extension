import { appendFileSync, renameSync, statSync } from 'node:fs';
import path from 'node:path';
import { cleanDetail } from './errors.js';
import { ensureDir } from './paths.js';

const MAX_BYTES = 256 * 1024;

/**
 * A small log for troubleshooting: events, codes and sizes. Callers never pass
 * it page text, translations or prompts.
 *
 * @typedef {(event: string, details?: Record<string, string | number | boolean | undefined>) => void} Log
 */

/** @param {string} dir @returns {Log} */
export function createLog(dir) {
  const file = path.join(dir, 'bridge.log');
  return (event, details = {}) => {
    const fields = Object.entries(details)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => `${key}=${JSON.stringify(typeof value === 'string' ? cleanDetail(value) : value)}`);
    try {
      ensureDir(dir);
      if (size(file) > MAX_BYTES) renameSync(file, `${file}.1`);
      const line = [new Date().toISOString(), process.pid, event, ...fields].join(' ');
      appendFileSync(file, `${line}\n`, { mode: 0o600 });
    } catch {
      // A full disk must not take translation down with it.
    }
  };
}

function size(/** @type {string} */ file) {
  try {
    return statSync(file).size;
  } catch {
    return 0;
  }
}
