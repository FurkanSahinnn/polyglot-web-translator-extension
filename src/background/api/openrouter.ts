/** OpenRouter: OpenAI's dialect in front of many vendors. */

import { chatCompletion } from './chat-completions';
import type { Completion, CompletionRequest } from './completion';

/** Attribution shown on OpenRouter's activity dashboard. */
export const OPENROUTER_HEADERS: Record<string, string> = {
  'HTTP-Referer': 'https://github.com/FurkanSahinnn/polyglot-web-translator-extension',
  'X-Title': 'Polyglot Web Translator'
};

/** OpenRouter checks the balance against this figure, so asking for more shuts out small accounts. */
const MAX_TOKENS = 8192;

export function completeWithOpenRouter(request: CompletionRequest): Promise<Completion> {
  return chatCompletion({
    provider: 'OpenRouter',
    url: 'https://openrouter.ai/api/v1/chat/completions',
    headers: OPENROUTER_HEADERS,
    request,
    // Parameters a vendor does not support are dropped by OpenRouter.
    params: { stream: true, temperature: 0.3, max_tokens: MAX_TOKENS }
  });
}
