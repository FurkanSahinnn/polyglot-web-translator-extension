/**
 * @typedef {'bad-request' | 'unsupported-protocol' | 'cli-missing' | 'cli-signed-out'
 *   | 'cli-outdated' | 'cli-unsafe' | 'model-unavailable' | 'rate-limited' | 'network'
 *   | 'timeout' | 'refused' | 'cancelled' | 'cli-error' | 'internal'} ErrorCode
 */

export class BridgeError extends Error {
  /**
   * @param {ErrorCode} code
   * @param {string} message English detail, safe to show.
   */
  constructor(code, message) {
    super(message);
    this.name = 'BridgeError';
    this.code = code;
  }
}

/** @param {unknown} error */
export function toBridgeError(error) {
  if (error instanceof BridgeError) return error;
  return new BridgeError('internal', cleanDetail(error instanceof Error ? error.message : String(error)));
}

/** @returns {BridgeError} */
export const unsafe = (/** @type {string} */ detail) =>
  new BridgeError('cli-unsafe', `${detail} The translation was stopped.`);

const SIGNED_OUT =
  /not logged in|logged out|please run \/login|(?:log|sign) ?in (?:again|required|to continue)|authentication[ _]?(?:required|failed|error)|unauthori[sz]ed|invalid (?:x-)?api[- ]key|invalid[ _]credentials|(?:token|session|login)[^.]{0,40}(?:expired|revoked|invalid)|refresh token/i;
const LIMIT =
  /rate.?limit|(?:usage|session|weekly|spend(?:ing)?|free|quota|credit)[^.]{0,30}(?:limit|exceeded|exhausted|reached)|limit (?:reached|exceeded)|hit your[^.]{0,30}limit|too many requests|insufficient[ _](?:quota|credits?)|credit balance|out of credits/i;
/** Too much text, not too much use. */
const TOO_LONG = /(?:input|output|prompt|context)[- ](?:token|length|window|is)[^.]{0,40}(?:exceed|too (?:long|large)|limit)|maximum context|too many (?:input )?tokens/i;
const PER_TIME = /rate.?limit|per (?:minute|hour|day)/i;
const MODEL =
  /model[^.\n]{0,120}(?:not found|not exist|not (?:be )?(?:available|supported)|unavailable|unknown|invalid|no access)|(?:unknown|invalid|unsupported|unrecognized) model|model[_ ]not[_ ]found|issue with the selected model/i;
const NETWORK =
  /ECONN(?:REFUSED|RESET|ABORTED)|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ENETUNREACH|EHOSTUNREACH|EPIPE|connection (?:refused|error|reset|failed|closed)|fetch failed|network (?:error|is unreachable)|unable to connect|could not (?:connect|resolve)|error sending request|stream disconnected|dns error|offline|certificate/i;

/**
 * Turn what a CLI said about a failure into one of our codes.
 *
 * @param {string} text
 * @param {number | null | undefined} [status] HTTP status from the model API, when known.
 * @returns {BridgeError}
 */
export function classifyFailure(text, status) {
  const message = cleanDetail(text) || (status ? `The model service answered ${status}.` : 'The tool failed without a reason.');
  /** @returns {ErrorCode} */
  const code = () => {
    if (status === 401) return 'cli-signed-out';
    if (status === 429 || status === 402) return 'rate-limited';
    if (status === 404) return 'model-unavailable';
    if (LIMIT.test(message) && (!TOO_LONG.test(message) || PER_TIME.test(message))) return 'rate-limited';
    if (MODEL.test(message)) return 'model-unavailable';
    if (SIGNED_OUT.test(message)) return 'cli-signed-out';
    if (!status && NETWORK.test(message)) return 'network';
    return 'cli-error';
  };
  return new BridgeError(code(), message);
}

// eslint-disable-next-line no-control-regex
const ANSI = /\u001b\[[0-9;?]*[ -/]*[@-~]/g;
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]+/g;
/** Known prefixes, with a digit somewhere, so that `--skip-permissions` stays readable. */
const SECRET =
  /\b(?:(?:sk|pk|rk|key|token|sess|gh[a-z]|github_pat|glpat|xox[a-z])[-_]|AIza|ya29\.|AKIA|eyJ)(?=[-_.A-Za-z0-9]*\d)[-_A-Za-z0-9]{12,}(?:\.[-_A-Za-z0-9]+)*/g;

/** One short line without terminal codes or anything shaped like a credential. */
export function cleanDetail(/** @type {unknown} */ text) {
  return String(text ?? '')
    .replace(ANSI, '')
    .replace(CONTROL, ' ')
    .replace(SECRET, '[hidden]')
    .replace(/ {2,}/g, ' ')
    .trim()
    .slice(0, 300);
}
