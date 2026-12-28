/** One more try for failures that tend to pass by themselves. */

import { abortFailure, toFailure } from './failure';

const BACKOFF_MS = 800;
/** Asked to wait longer than this, telling the user beats keeping them waiting. */
const LONGEST_WAIT_MS = 5_000;

export async function retryOnce<T>(
  attempt: () => Promise<T>,
  mayRetry: () => boolean,
  signal: AbortSignal
): Promise<T> {
  try {
    return await attempt();
  } catch (error) {
    const failure = toFailure(error);
    const wait = failure.retryAfterMs ?? BACKOFF_MS;
    if (!failure.retryable || !mayRetry() || signal.aborted || wait > LONGEST_WAIT_MS) throw failure;

    await pause(wait, signal);
    return attempt();
  }
}

function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      reject(abortFailure(signal));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop);
      resolve();
    }, ms);
    signal.addEventListener('abort', stop, { once: true });
  });
}
