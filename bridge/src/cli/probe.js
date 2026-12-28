import { spawn } from 'node:child_process';
import { LIMITS, PROTOCOL_VERSION, VERSION } from '../constants.js';
import { cleanDetail } from '../errors.js';
import { FrameReader, encodeFrame } from '../framing.js';

/**
 * Start the installed bridge exactly as a browser would, with next to nothing
 * in PATH, and ask it things.
 *
 * @param {import('../paths.js').System} sys
 * @param {string} launcher @param {string[]} callerArgs What a browser passes to prove who is calling.
 */
export function openBridge(sys, launcher, callerArgs) {
  const windows = sys.platform === 'win32';
  const env = { ...sys.env, PATH: windows ? sys.env.PATH : '/usr/bin:/bin' };
  const quoted = [launcher, ...callerArgs].map((part) => `"${part}"`).join(' ');
  // Browsers use cmd.exe for a .cmd file too. The IDs were validated on install.
  const child = windows
    ? spawn(sys.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `"${quoted}"`], {
        env,
        windowsHide: true,
        windowsVerbatimArguments: true
      })
    : spawn(launcher, callerArgs, { env });

  const reader = new FrameReader();
  /** @type {Map<string, (reply: any) => void>} */
  const waiting = new Map();
  let errors = '';
  /** @type {Promise<never>} */
  const failed = new Promise((_, reject) => {
    const fail = (/** @type {string} */ reason) => reject(new Error(cleanDetail(reason)));
    child.on('error', (error) => fail(error.message));
    child.on('close', (code) => fail(errors || `it stopped with code ${code}`));
    child.stdout.on('data', (chunk) => {
      try {
        for (const reply of reader.push(chunk)) waiting.get(/** @type {any} */ (reply)?.id)?.(reply);
      } catch {
        fail('it printed something that is not part of the protocol');
      }
    });
  });
  failed.catch(() => {});
  child.stderr.on('data', (chunk) => (errors = `${errors}${chunk}`.slice(-500)));
  child.stdin.on('error', () => {});

  let lastId = 0;
  /** @param {Record<string, unknown>} request @returns {Promise<any>} */
  const ask = async (request) => {
    const id = `doctor-${++lastId}`;
    const answer = new Promise((resolve) => waiting.set(id, resolve));
    child.stdin.write(encodeFrame({ ...request, id }));
    /** @type {NodeJS.Timeout | undefined} */
    let timer;
    const late = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('it did not answer in time')), 2 * LIMITS.startMs);
    });
    try {
      const reply = await Promise.race([answer, failed, late]);
      if (reply.type === 'error') throw new Error(reply.message);
      return reply;
    } finally {
      clearTimeout(timer);
    }
  };

  return {
    hello: () => ask({ type: 'hello', protocol: PROTOCOL_VERSION, extensionVersion: `doctor-${VERSION}` }),
    ask,
    async close() {
      child.stdin.end();
      if (child.exitCode === null) await new Promise((resolve) => child.once('close', resolve));
    }
  };
}
