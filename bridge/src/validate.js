import { ENGINES, LIMITS } from './constants.js';
import { BridgeError } from './errors.js';

/**
 * @typedef {import('./constants.js').EngineId} EngineId
 * @typedef {{ type: 'hello', id: string, protocol: number, extensionVersion: string }
 *   | { type: 'status', id: string, engine: EngineId, refresh?: boolean }
 *   | { type: 'models', id: string, engine: EngineId }
 *   | { type: 'translate', id: string, engine: EngineId, model?: string, system: string, user: string }
 *   | { type: 'cancel', id: string }} Request
 */

const ID = /^[A-Za-z0-9_-]{1,64}$/;
/** Never starts with '-', so it cannot be read as an option. */
const MODEL = /^[A-Za-z0-9][A-Za-z0-9._:/@+[\]-]{0,199}$/;

const isEngine = (/** @type {unknown} */ value) =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(ENGINES, value);
const isText = (/** @type {unknown} */ value, /** @type {number} */ max) =>
  typeof value === 'string' && value.length <= max && value.trim().length > 0 && !value.includes('\0');

/** @type {Record<string, Record<string, { required?: boolean, check: (value: unknown) => boolean }>>} */
const SHAPES = {
  hello: {
    protocol: { required: true, check: Number.isInteger },
    extensionVersion: { required: true, check: (v) => typeof v === 'string' && v.length <= 64 }
  },
  status: {
    engine: { required: true, check: isEngine },
    refresh: { check: (v) => typeof v === 'boolean' }
  },
  models: { engine: { required: true, check: isEngine } },
  translate: {
    engine: { required: true, check: isEngine },
    model: { check: (v) => v === '' || (typeof v === 'string' && MODEL.test(v)) },
    system: { required: true, check: (v) => isText(v, LIMITS.systemChars) },
    user: { required: true, check: (v) => isText(v, LIMITS.userChars) }
  },
  cancel: {}
};

/** The id to answer under, or '' when the message has no usable one. */
export function requestId(/** @type {unknown} */ message) {
  const id = /** @type {{ id?: unknown } | null | undefined} */ (message)?.id;
  return typeof id === 'string' && ID.test(id) ? id : '';
}

/**
 * Accept exactly the requests in PROTOCOL.md. A field we do not know is an
 * error rather than ignored: nobody should believe that sending `args` works.
 *
 * @param {unknown} message
 * @returns {Request}
 */
export function parseRequest(message) {
  const bad = (/** @type {string} */ detail) => new BridgeError('bad-request', detail);
  if (message === null || typeof message !== 'object' || Array.isArray(message)) {
    throw bad('Expected a JSON object.');
  }
  const record = /** @type {Record<string, unknown>} */ (message);
  if (!requestId(message)) throw bad('Missing or malformed "id".');
  if (typeof record.type !== 'string' || !Object.prototype.hasOwnProperty.call(SHAPES, record.type)) {
    throw bad('Unknown request type.');
  }
  const shape = SHAPES[record.type];
  for (const key of Object.keys(record)) {
    if (key !== 'type' && key !== 'id' && !Object.prototype.hasOwnProperty.call(shape, key)) {
      throw bad(`Unknown field "${key.slice(0, 40)}".`);
    }
  }
  for (const [key, rule] of Object.entries(shape)) {
    const value = record[key];
    if (value === undefined ? rule.required : !rule.check(value)) {
      throw bad(`Missing, malformed or oversized "${key}".`);
    }
  }
  return /** @type {Request} */ (/** @type {unknown} */ (record));
}
