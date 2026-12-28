/**
 * Settle with `work`, or reject as soon as `signal` aborts.
 *
 * @template T
 * @param {Promise<T>} work @param {AbortSignal} signal
 * @returns {Promise<T>}
 */
export function abortable(work, signal) {
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}
