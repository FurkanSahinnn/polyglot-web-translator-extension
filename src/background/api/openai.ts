/** OpenAI, through chat completions. */

import { TranslationFailure } from '../failure';
import { chatCompletion } from './chat-completions';
import type { Completion, CompletionRequest } from './completion';

/** Covers the hidden reasoning as well as the answer. */
const MAX_COMPLETION_TOKENS = 16_000;

/**
 * GPT-4 and older take a temperature. Every generation since GPT-5, and the
 * o-series, accepts only the default one and wants `max_completion_tokens`.
 * A name we cannot place is treated as new, because new models are what appears.
 */
export function isLegacyChatModel(model: string): boolean {
  const match = /^(?:ft:)?(?:chat)?gpt-(\d+)/i.exec(model);
  return match !== null && Number(match[1]) < 5;
}

export async function completeWithOpenAI(request: CompletionRequest): Promise<Completion> {
  const send = (stream: boolean) =>
    chatCompletion({
      provider: 'OpenAI',
      url: 'https://api.openai.com/v1/chat/completions',
      request,
      params: {
        stream,
        // Old models have output caps between 4k and 32k and reject a request above
        // theirs. Leaving the field out means "up to the model's own cap".
        ...(isLegacyChatModel(request.model)
          ? { temperature: 0.3 }
          : { max_completion_tokens: MAX_COMPLETION_TOKENS })
      }
    });

  try {
    return await send(true);
  } catch (error) {
    // Organisations that have not verified their identity may use the newest
    // models but not stream them.
    if (error instanceof TranslationFailure && error.param === 'stream') return send(false);
    throw error;
  }
}
