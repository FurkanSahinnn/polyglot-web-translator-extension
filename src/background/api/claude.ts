/** Anthropic Claude, through the Messages API. */

import { httpFailure, parseErrorBody, postStream } from './http';
import { refused, type Completion, type CompletionRequest } from './completion';

const PROVIDER = 'Claude';

/** Thinking counts towards this too, so it is well above what a translation needs. */
const MAX_TOKENS = 16_000;

export const CLAUDE_HEADERS: Record<string, string> = {
  'anthropic-version': '2023-06-01',
  // Required for calls that come straight from a browser.
  'anthropic-dangerous-direct-browser-access': 'true'
};

interface ClaudeEvent {
  type?: string;
  delta?: {
    type?: string;
    text?: string;
    stop_reason?: string | null;
    stop_details?: { category?: string | null } | null;
  };
  error?: { type?: string };
}

/** Errors after the stream has started have a type but no HTTP status. */
const STATUS_BY_ERROR_TYPE: Record<string, number> = {
  invalid_request_error: 400,
  authentication_error: 401,
  billing_error: 402,
  permission_error: 403,
  not_found_error: 404,
  rate_limit_error: 429,
  overloaded_error: 529
};

/**
 * Whether the model takes `output_config.effort`: Opus from 4.5, every other
 * family from 4.6. Earlier models reject the field. Dated ids of the first
 * generation-4 models ("claude-sonnet-4-20250514") have no minor version.
 */
export function supportsEffort(model: string): boolean {
  const match = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2})(?!\d))?/.exec(model);
  if (!match) return false;
  const major = Number(match[2]);
  const minor = Number(match[3] ?? 0);
  return major > 4 || (major === 4 && minor >= (match[1] === 'opus' ? 5 : 6));
}

export async function completeWithClaude(request: CompletionRequest): Promise<Completion> {
  let stopReason: string | undefined;
  let refusalCategory: string | undefined;

  await postStream({
    provider: PROVIDER,
    url: 'https://api.anthropic.com/v1/messages',
    headers: { 'x-api-key': request.apiKey, ...CLAUDE_HEADERS },
    body: {
      model: request.model,
      max_tokens: MAX_TOKENS,
      stream: true,
      system: request.prompt.system,
      messages: [{ role: 'user', content: request.prompt.user }],
      // No sampling parameters: current models answer them with a 400. No `thinking`
      // either, since several of them cannot switch it off. Low effort is the
      // supported way to have them start writing right away.
      ...(supportsEffort(request.model) ? { output_config: { effort: 'low' } } : {})
    },
    signal: request.signal,
    onData: (data) => {
      const event = data as ClaudeEvent;
      switch (event.type) {
        case 'content_block_delta':
          if (event.delta?.type === 'text_delta' && event.delta.text) {
            request.onText(event.delta.text);
          }
          break;
        case 'message_delta':
          if (event.delta?.stop_reason) stopReason = event.delta.stop_reason;
          refusalCategory = event.delta?.stop_details?.category ?? refusalCategory;
          break;
        case 'error':
          throw httpFailure(
            PROVIDER,
            STATUS_BY_ERROR_TYPE[event.error?.type ?? ''] ?? 500,
            parseErrorBody(event)
          );
      }
    }
  });

  if (stopReason === 'refusal') throw refused(PROVIDER, refusalCategory ?? 'safety');

  // No stop reason at all means the connection was closed before the end.
  return { truncated: stopReason === 'max_tokens' || stopReason === undefined };
}
