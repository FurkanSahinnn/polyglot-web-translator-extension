import { endianness } from 'node:os';
import { LIMITS } from './constants.js';

/**
 * Native messaging framing: a 4-byte length in the machine's own byte order,
 * then that many bytes of UTF-8 JSON.
 */

const little = endianness() === 'LE';

/** @param {unknown} message */
export function encodeFrame(message) {
  const body = Buffer.from(JSON.stringify(message), 'utf8');
  const frame = Buffer.allocUnsafe(4 + body.length);
  if (little) frame.writeUInt32LE(body.length, 0);
  else frame.writeUInt32BE(body.length, 0);
  body.copy(frame, 4);
  return frame;
}

/** Thrown when the byte stream can no longer be followed. */
export class FramingError extends Error {}

export class FrameReader {
  /** @type {Buffer[]} */
  #chunks = [];
  #size = 0;
  /** @type {number | undefined} */
  #expected;

  constructor(maxBytes = LIMITS.frameBytes) {
    this.maxBytes = maxBytes;
  }

  /**
   * Feed bytes, get back every message they completed. A frame that is not
   * JSON comes back as `undefined`; the ones after it are still readable.
   *
   * @param {Buffer} chunk
   * @returns {unknown[]}
   */
  push(chunk) {
    this.#chunks.push(chunk);
    this.#size += chunk.length;
    const messages = [];
    for (;;) {
      if (this.#expected === undefined) {
        const header = this.#take(4);
        if (!header) return messages;
        this.#expected = little ? header.readUInt32LE(0) : header.readUInt32BE(0);
        if (this.#expected > this.maxBytes) {
          throw new FramingError(`A message of ${this.#expected} bytes is over the limit.`);
        }
      }
      const body = this.#take(this.#expected);
      if (!body) return messages;
      this.#expected = undefined;
      try {
        messages.push(JSON.parse(body.toString('utf8')));
      } catch {
        messages.push(undefined);
      }
    }
  }

  /** @param {number} length */
  #take(length) {
    if (this.#size < length) return undefined;
    const all = this.#chunks.length === 1 ? this.#chunks[0] : Buffer.concat(this.#chunks);
    const rest = all.subarray(length);
    this.#chunks = rest.length ? [rest] : [];
    this.#size = rest.length;
    return all.subarray(0, length);
  }
}

/**
 * Cut text into pieces that fit a `delta`, never through a surrogate pair.
 *
 * @param {string} text
 */
export function splitText(text, max = LIMITS.deltaChars) {
  const pieces = [];
  for (let start = 0; start < text.length; ) {
    let end = Math.min(start + max, text.length);
    if (end < text.length && isHighSurrogate(text.charCodeAt(end - 1)) && end - start > 1) end--;
    pieces.push(text.slice(start, end));
    start = end;
  }
  return pieces;
}

const isHighSurrogate = (/** @type {number} */ unit) => unit >= 0xd800 && unit <= 0xdbff;
