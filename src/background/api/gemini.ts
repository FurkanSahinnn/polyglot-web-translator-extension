/** Google Gemini. */

import { httpFailure, parseErrorBody, postStream } from './http';
import { refused, type Completion, type CompletionRequest } from './completion';

const PROVIDER = 'Gemini';

interface GeminiChunk {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string; thought?: boolean }> };
    finishReason?: string;
  }>;
  promptFeedback?: { blockReason?: string };
  error?: { code?: number };
}

/** Finish reasons that mean the answer was withheld or cut off on purpose. */
const BLOCKED = new Set(['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII']);

/** From generation 3 on, Google advises against moving the temperature off its default. */
function takesTemperature(model: string): boolean {
  const match = /^gemini-(\d+)/i.exec(model);
  return match !== null && Number(match[1]) < 3;
}

export async function completeWithGemini(request: CompletionRequest): Promise<Completion> {
  let finishReason: string | undefined;

  await postStream({
    provider: PROVIDER,
    url:
      'https://generativelanguage.googleapis.com/v1beta/models/' +
      `${encodeURIComponent(request.model)}:streamGenerateContent?alt=sse`,
    // In a header rather than the query, so the key stays out of the URL.
    headers: { 'x-goog-api-key': request.apiKey },
    body: {
      systemInstruction: { parts: [{ text: request.prompt.system }] },
      contents: [{ role: 'user', parts: [{ text: request.prompt.user }] }],
      // No output cap: the default is the model's own limit, which differs per model.
      ...(takesTemperature(request.model) ? { generationConfig: { temperature: 0.3 } } : {})
    },
    signal: request.signal,
    onData: (data) => {
      const chunk = data as GeminiChunk;
      if (chunk.error) {
        throw httpFailure(PROVIDER, chunk.error.code ?? 500, parseErrorBody(chunk));
      }
      if (chunk.promptFeedback?.blockReason) {
        throw refused(PROVIDER, chunk.promptFeedback.blockReason);
      }

      const candidate = chunk.candidates?.[0];
      for (const part of candidate?.content?.parts ?? []) {
        if (part.text && !part.thought) request.onText(part.text);
      }
      if (candidate?.finishReason) finishReason = candidate.finishReason;
    }
  });

  if (finishReason && BLOCKED.has(finishReason)) throw refused(PROVIDER, finishReason);

  // No finish reason at all means the connection was closed before the end.
  return { truncated: finishReason === 'MAX_TOKENS' || finishReason === undefined };
}
