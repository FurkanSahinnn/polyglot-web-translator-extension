/** The streaming "chat completions" dialect that OpenAI and OpenRouter share. */

import { httpFailure, parseErrorBody, postStream } from './http';
import { refused, type Completion, type CompletionRequest } from './completion';

interface ChatMessage {
  content?: string | null;
  refusal?: string | null;
}

interface ChatChunk {
  choices?: Array<{
    /** Streamed answers carry `delta`, unstreamed ones `message`. */
    delta?: ChatMessage;
    message?: ChatMessage;
    finish_reason?: string | null;
  }>;
  error?: { code?: unknown };
}

export async function chatCompletion(options: {
  provider: string;
  url: string;
  headers?: Record<string, string>;
  request: CompletionRequest;
  /** Everything besides model and messages. */
  params: Record<string, unknown>;
}): Promise<Completion> {
  const { provider, request } = options;
  let refusal = '';
  let finishReason: string | undefined;

  await postStream({
    provider,
    url: options.url,
    headers: { Authorization: `Bearer ${request.apiKey}`, ...options.headers },
    body: {
      model: request.model,
      messages: [
        { role: 'system', content: request.prompt.system },
        { role: 'user', content: request.prompt.user }
      ],
      ...options.params
    },
    signal: request.signal,
    onData: (data) => {
      const chunk = data as ChatChunk;
      if (chunk.error) {
        // Headers were already sent as 200, so the real status is in the body.
        const status = typeof chunk.error.code === 'number' ? chunk.error.code : 502;
        throw httpFailure(provider, status, parseErrorBody(chunk));
      }

      const choice = chunk.choices?.[0];
      const message = choice?.delta ?? choice?.message;
      if (message?.refusal) refusal += message.refusal;
      if (message?.content) request.onText(message.content);
      if (choice?.finish_reason) finishReason = choice.finish_reason;
    }
  });

  if (refusal) throw refused(provider, refusal);
  if (finishReason === 'content_filter') throw refused(provider, 'content filter');

  // No finish reason at all means the connection was closed before the end.
  return { truncated: finishReason === 'length' || finishReason === undefined };
}
