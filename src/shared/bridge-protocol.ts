/**
 * Messages exchanged with the native messaging host in `bridge/`.
 * `bridge/PROTOCOL.md` is the human-readable version; keep the two in step.
 *
 * The extension never sends argv, paths or environment. It names an engine from
 * a fixed list and supplies text; the host decides how that engine is run.
 */

import type { DynamicModelItem, LocalEngineStatus, LocalProviderType } from './types';

export type BridgeRequest =
  | { type: 'hello'; id: string; protocol: number; extensionVersion: string }
  /** `refresh` skips the host's short-lived cache. */
  | { type: 'status'; id: string; engine: LocalProviderType; refresh?: boolean }
  | { type: 'models'; id: string; engine: LocalProviderType }
  | {
      type: 'translate';
      id: string;
      engine: LocalProviderType;
      /** Omitted or empty: the host's default for that engine. */
      model?: string;
      system: string;
      user: string;
    }
  /** Ends the translate request with the same id; it answers with `cancelled`. */
  | { type: 'cancel'; id: string };

export type BridgeErrorCode =
  | 'bad-request'
  | 'unsupported-protocol'
  | 'cli-missing'
  | 'cli-signed-out'
  | 'cli-outdated'
  /** The CLI could not be proven to run without tools, so nothing was sent. */
  | 'cli-unsafe'
  | 'model-unavailable'
  | 'rate-limited'
  | 'network'
  | 'timeout'
  | 'refused'
  | 'cancelled'
  | 'cli-error'
  | 'internal';

export type BridgeResponse =
  | { type: 'hello'; id: string; protocol: number; version: string; platform: string }
  | { type: 'status'; id: string; engine: LocalProviderType; status: LocalEngineStatus }
  | { type: 'models'; id: string; models: DynamicModelItem[]; defaultModel?: string }
  /** The next piece of raw model output, at most 256 KB per message. */
  | { type: 'delta'; id: string; text: string }
  /** Terminal. All text has already been sent as deltas. */
  | { type: 'done'; id: string; model?: string; truncated: boolean }
  /** Terminal for the request with this id. `message` is English detail. */
  | { type: 'error'; id: string; code: BridgeErrorCode; message: string };
