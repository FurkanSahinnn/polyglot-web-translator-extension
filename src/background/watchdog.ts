/** Abort signals that also fire on their own when time runs out. */

import { TranslationFailure, abortFailure } from './failure';

export interface Watchdog {
  signal: AbortSignal;
  /** Something arrived: start counting from zero again. */
  touch: () => void;
  dispose: () => void;
}

/**
 * Follows `parent` and additionally aborts with a `timeout` failure after
 * `limitMs` without a `touch()`. A caller that never touches it gets a hard cap.
 */
export function startWatchdog(
  parent: AbortSignal | undefined,
  limitMs: number,
  message: string
): Watchdog {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const dispose = () => {
    clearTimeout(timer);
    parent?.removeEventListener('abort', follow);
  };
  const follow = () => {
    dispose();
    if (parent) controller.abort(abortFailure(parent));
  };
  const touch = () => {
    clearTimeout(timer);
    if (controller.signal.aborted) return;
    timer = setTimeout(() => {
      dispose();
      controller.abort(new TranslationFailure('timeout', message));
    }, limitMs);
  };

  touch();
  if (parent?.aborted) follow();
  else parent?.addEventListener('abort', follow);

  return { signal: controller.signal, touch, dispose };
}
