/** One translation at a time, streamed from the worker. */

import { useCallback, useEffect, useRef, useState } from 'react';
import { startTranslation } from '../translate-client';
import type { ProviderType, TranslationErrorCode, TranslationResult } from '../types';

export interface Job {
  text: string;
  targetLang: string;
  provider: ProviderType;
}

export type TranslationState =
  | { phase: 'idle' }
  | { phase: 'running'; job: Job; partial: string; startedAt: number }
  | { phase: 'done'; job: Job; result: TranslationResult }
  | {
      phase: 'failed';
      job: Job;
      code: TranslationErrorCode;
      provider: ProviderType;
      detail?: string;
    };

const IDLE: TranslationState = { phase: 'idle' };

export function useTranslation() {
  const [state, setState] = useState<TranslationState>(IDLE);
  /** Stops the current job; also identifies it, so late answers of older ones are ignored. */
  const running = useRef<(() => void) | null>(null);

  /** Stops whatever is running and forgets the last result or error. */
  const reset = useCallback(() => {
    const stop = running.current;
    running.current = null;
    stop?.();
    setState(IDLE);
  }, []);

  useEffect(
    () => () => {
      running.current?.();
      running.current = null;
    },
    []
  );

  const start = useCallback((job: Job) => {
    running.current?.();

    const handle = startTranslation({ ...job }, (partial) => {
      if (running.current !== handle.cancel) return;
      setState((current) => (current.phase === 'running' ? { ...current, partial } : current));
    });
    running.current = handle.cancel;
    setState({ phase: 'running', job, partial: '', startedAt: Date.now() });

    void handle.response.then((response) => {
      if (running.current !== handle.cancel) return;
      running.current = null;

      if (response.success && response.result) {
        setState({ phase: 'done', job, result: response.result });
      } else if (response.errorCode === 'cancelled') {
        setState(IDLE);
      } else {
        setState({
          phase: 'failed',
          job,
          code: response.errorCode ?? 'unknown',
          provider: response.provider ?? job.provider,
          detail: response.error
        });
      }
    });
  }, []);

  return { state, start, reset };
}
