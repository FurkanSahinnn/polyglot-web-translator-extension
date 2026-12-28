// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { completeWithClaude, supportsEffort } from '@/background/api/claude';
import { completeWithGemini } from '@/background/api/gemini';
import { completeWithOpenAI, isLegacyChatModel } from '@/background/api/openai';
import { completeWithOpenRouter } from '@/background/api/openrouter';
import type { Completion, CompletionRequest } from '@/background/api/completion';
import { validateApiKey } from '@/background/api/validate';
import { TranslationFailure } from '@/background/failure';
import { runTranslation } from '@/background/run-translation';
import type { ApiProviderType } from '@/shared/types';
import { errorResponse, mockFetch, sse, streamResponse } from './helpers';

const prompt = { mode: 'text' as const, system: 'SYSTEM', user: 'USER' };
const KEY = 'sk-test-0123456789abcdef';

async function complete(
  run: (request: CompletionRequest) => Promise<Completion>,
  model: string
): Promise<{ text: string; truncated: boolean }> {
  let text = '';
  const signal = new AbortController().signal;
  const { truncated } = await run({ prompt, apiKey: KEY, model, signal, onText: (d) => (text += d) });
  return { text, truncated };
}

afterEach(() => {
  vi.useRealTimers();
});

const claudeStream = (...tail: unknown[]) =>
  sse(
    { type: 'message_start', message: {} },
    { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '' } },
    { type: 'content_block_delta', delta: { type: 'signature_delta', signature: 'x' } },
    { type: 'ping' },
    { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Mer' } },
    { type: 'content_block_delta', delta: { type: 'text_delta', text: 'haba' } },
    ...tail
  );

describe('Claude', () => {
  it('sends neither sampling nor thinking parameters, and asks for low effort', async () => {
    const http = mockFetch(
      streamResponse(claudeStream({ type: 'message_delta', delta: { stop_reason: 'end_turn' } }))
    );
    expect(await complete(completeWithClaude, 'claude-opus-5-6')).toEqual({ text: 'Merhaba', truncated: false });
    expect(http.body()).toEqual({
      model: 'claude-opus-5-6',
      max_tokens: 16000,
      stream: true,
      system: 'SYSTEM',
      messages: [{ role: 'user', content: 'USER' }],
      output_config: { effort: 'low' }
    });
    expect(http.headers()).toMatchObject({ 'x-api-key': KEY, 'anthropic-version': '2023-06-01' });
  });

  it.each([
    ['claude-haiku-5-5', true],
    ['claude-sonnet-5', true],
    ['claude-fable-5-2', true],
    ['claude-opus-4-5-20251101', true],
    ['claude-sonnet-4-6', true],
    ['claude-haiku-4-5-20251001', false],
    ['claude-sonnet-4-5', false],
    ['claude-sonnet-4-20250514', false],
    ['claude-3-5-haiku-20241022', false]
  ])('knows whether %s takes an effort level', (model, expected) => {
    expect(supportsEffort(model)).toBe(expected);
  });

  it('reports a refusal, even after some text', async () => {
    mockFetch(
      streamResponse(
        claudeStream({ type: 'message_delta', delta: { stop_reason: 'refusal', stop_details: { category: 'bio' } } })
      )
    );
    await expect(complete(completeWithClaude, 'claude-opus-5-6')).rejects.toMatchObject({
      code: 'refused',
      message: expect.stringContaining('bio')
    });
  });

  it('types an error that arrives inside the stream', async () => {
    mockFetch(streamResponse(claudeStream({ type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } })));
    await expect(complete(completeWithClaude, 'claude-opus-5-6')).rejects.toMatchObject({
      code: 'provider-error',
      retryable: true
    });
  });

  it('marks an answer cut off by the limit or by the connection', async () => {
    mockFetch(
      streamResponse(claudeStream({ type: 'message_delta', delta: { stop_reason: 'max_tokens' } })),
      streamResponse(claudeStream())
    );
    expect((await complete(completeWithClaude, 'claude-opus-5-6')).truncated).toBe(true);
    expect((await complete(completeWithClaude, 'claude-opus-5-6')).truncated).toBe(true);
  });
});

const chat = (content: string, finish: string | null = null) => ({
  choices: [{ delta: { content }, finish_reason: finish }]
});

describe('OpenAI', () => {
  it.each([
    ['gpt-3.5-turbo', true],
    ['gpt-4o-mini', true],
    ['gpt-4.1', true],
    ['ft:gpt-4o:acme::x', true],
    ['chatgpt-4o-latest', true],
    ['gpt-5-mini', false],
    ['gpt-6.1', false],
    ['gpt-12', false],
    ['o4-mini', false],
    ['something-new', false]
  ])('places %s in the right generation', (model, legacy) => {
    expect(isLegacyChatModel(model)).toBe(legacy);
  });

  it('uses the parameters each generation accepts', async () => {
    const done = () => streamResponse([...sse(chat('Mer'), chat('haba', 'stop')), 'data: [DONE]\n\n']);
    const http = mockFetch(done(), done());
    expect(await complete(completeWithOpenAI, 'gpt-6')).toEqual({ text: 'Merhaba', truncated: false });
    await complete(completeWithOpenAI, 'gpt-4o');

    const messages = [
      { role: 'system', content: 'SYSTEM' },
      { role: 'user', content: 'USER' }
    ];
    expect(http.body(0)).toEqual({ model: 'gpt-6', messages, stream: true, max_completion_tokens: 16000 });
    expect(http.body(1)).toEqual({ model: 'gpt-4o', messages, stream: true, temperature: 0.3 });
  });

  it('falls back to an unstreamed answer when the account may not stream', async () => {
    const http = mockFetch(
      errorResponse(400, { error: { message: 'must be verified to stream', param: 'stream', code: 'unsupported_value' } }),
      errorResponse(200, { choices: [{ message: { content: 'Merhaba' }, finish_reason: 'stop' }] })
    );
    expect(await complete(completeWithOpenAI, 'gpt-6')).toEqual({ text: 'Merhaba', truncated: false });
    expect(http.body(1).stream).toBe(false);
  });

  it('treats a refusal and the content filter as refused', async () => {
    mockFetch(
      streamResponse(sse({ choices: [{ delta: { refusal: 'No.' }, finish_reason: 'stop' }] })),
      streamResponse(sse(chat('x', 'content_filter')))
    );
    await expect(complete(completeWithOpenAI, 'gpt-6')).rejects.toMatchObject({ code: 'refused' });
    await expect(complete(completeWithOpenAI, 'gpt-6')).rejects.toMatchObject({ code: 'refused' });
  });
});

describe('OpenRouter', () => {
  it('streams, attributes the request and skips keep-alive comments', async () => {
    const http = mockFetch(streamResponse([': OPENROUTER PROCESSING\n\n', ...sse(chat('Merhaba', 'length'))]));
    expect(await complete(completeWithOpenRouter, 'vendor/model')).toEqual({ text: 'Merhaba', truncated: true });
    expect(http.body()).toMatchObject({ stream: true, max_tokens: 8192, temperature: 0.3 });
    expect(http.headers()).toMatchObject({ 'X-Title': 'Polyglot Web Translator' });
  });

  it('uses the status an error in the stream carries', async () => {
    mockFetch(streamResponse(sse({ error: { code: 429, message: 'slow down' }, choices: [] })));
    await expect(complete(completeWithOpenRouter, 'v/m')).rejects.toMatchObject({ code: 'rate-limited' });
  });
});

describe('Gemini', () => {
  const part = (text: string, finishReason?: string) => ({
    candidates: [{ content: { parts: [{ text: 'hidden', thought: true }, { text }] }, finishReason }]
  });

  it('streams from the event endpoint with the key in a header', async () => {
    const answer = () => streamResponse(sse(part('Mer'), part('haba', 'STOP')));
    const http = mockFetch(answer(), answer());
    expect(await complete(completeWithGemini, 'gemini-3-flash')).toEqual({ text: 'Merhaba', truncated: false });
    expect(http.url()).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash:streamGenerateContent?alt=sse'
    );
    expect(http.headers()).toMatchObject({ 'x-goog-api-key': KEY });
    expect(http.body()).toEqual({
      systemInstruction: { parts: [{ text: 'SYSTEM' }] },
      contents: [{ role: 'user', parts: [{ text: 'USER' }] }]
    });
    await complete(completeWithGemini, 'gemini-2.5-flash');
    expect(http.body(1).generationConfig).toEqual({ temperature: 0.3 });
  });

  it('treats a blocked prompt and a blocked answer as refused', async () => {
    mockFetch(
      streamResponse(sse({ promptFeedback: { blockReason: 'SAFETY' } })),
      streamResponse(sse(part('x', 'PROHIBITED_CONTENT')))
    );
    await expect(complete(completeWithGemini, 'gemini-3-flash')).rejects.toMatchObject({ code: 'refused' });
    await expect(complete(completeWithGemini, 'gemini-3-flash')).rejects.toMatchObject({ code: 'refused' });
  });
});

describe('error mapping', () => {
  it.each([
    [401, {}, 'auth', false],
    [403, {}, 'forbidden', false],
    [403, { code: 'model_not_found' }, 'model-unavailable', false],
    [403, { metadata: { reasons: ['violence'] } }, 'refused', false],
    [400, { details: [{ reason: 'API_KEY_INVALID' }] }, 'auth', false],
    [400, { message: 'x/y is not a valid model ID' }, 'model-unavailable', false],
    [400, {}, 'provider-error', false],
    [402, {}, 'no-credit', false],
    [404, {}, 'model-unavailable', false],
    [408, {}, 'provider-error', true],
    [429, {}, 'rate-limited', true],
    [400, { message: 'Your credit balance is too low to access the API.' }, 'no-credit', false],
    [429, { code: 'insufficient_quota' }, 'no-credit', false],
    [503, {}, 'provider-error', true],
    [529, {}, 'provider-error', true]
  ])('HTTP %i %j becomes %s', async (status, error, code, retryable) => {
    mockFetch(errorResponse(status, { error }));
    await expect(complete(completeWithClaude, 'claude-opus-5-6')).rejects.toMatchObject({ code, retryable });
  });

  it('reports a failed connection as network and hides HTML error pages', async () => {
    mockFetch(new TypeError('Failed to fetch'), new Response('<html>Bad gateway</html>', { status: 502 }));
    await expect(complete(completeWithClaude, 'claude-opus-5-6')).rejects.toMatchObject({ code: 'network' });
    await expect(complete(completeWithClaude, 'claude-opus-5-6')).rejects.toMatchObject({
      message: 'Claude: request failed (HTTP 502)'
    });
  });
});

describe('runTranslation', () => {
  const job = (overrides: Partial<Parameters<typeof runTranslation>[0]> = {}) => ({
    provider: 'claude' as const,
    model: 'claude-opus-5-6',
    apiKey: KEY,
    text: 'Hello, how are you?',
    targetLang: 'tr',
    signal: new AbortController().signal,
    ...overrides
  });
  const good = () =>
    streamResponse(claudeStream({ type: 'message_delta', delta: { stop_reason: 'end_turn' } }));

  it('retries once, waiting as long as the provider asked', async () => {
    const http = mockFetch(errorResponse(429, {}, { 'retry-after': '0' }), good());
    expect((await runTranslation(job())).text).toBe('Merhaba');
    expect(http.fetchMock).toHaveBeenCalledTimes(2);

    const failing = mockFetch(
      errorResponse(503, {}, { 'retry-after': '0' }),
      errorResponse(503, {}, { 'retry-after': '0' }),
      good()
    );
    await expect(runTranslation(job())).rejects.toMatchObject({ code: 'provider-error' });
    expect(failing.fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not retry a long wait, a rejected key, or text already shown', async () => {
    const answers = [
      errorResponse(429, {}, { 'retry-after': '60' }),
      errorResponse(401, {}),
      streamResponse(claudeStream({ type: 'error', error: { type: 'overloaded_error' } }))
    ];
    for (const answer of answers) {
      const http = mockFetch(answer, good());
      await expect(runTranslation(job())).rejects.toBeInstanceOf(TranslationFailure);
      expect(http.fetchMock).toHaveBeenCalledTimes(1);
    }
  });

  it('cancels while waiting for the second try', async () => {
    const controller = new AbortController();
    const http = mockFetch(new TypeError('Failed to fetch'), good());
    const running = runTranslation(job({ signal: controller.signal }));
    setTimeout(() => controller.abort(), 50);
    await expect(running).rejects.toMatchObject({ code: 'cancelled' });
    expect(http.fetchMock).toHaveBeenCalledTimes(1);
  });

  it('gives up on silence, but not on a slow steady stream', async () => {
    vi.useFakeTimers();
    mockFetch();
    const silent = expect(runTranslation(job())).rejects.toMatchObject({ code: 'timeout' });
    await vi.advanceTimersByTimeAsync(61_000);
    await silent;

    mockFetch(streamResponse(claudeStream({ type: 'message_delta', delta: { stop_reason: 'end_turn' } }), { gapMs: 30_000 }));
    const steady = runTranslation(job());
    await vi.advanceTimersByTimeAsync(230_000);
    expect((await steady).text).toBe('Merhaba');
  });

  it('caps the total time however steadily it streams', async () => {
    vi.useFakeTimers();
    mockFetch(streamResponse(Array.from({ length: 20 }, () => ': ping\n\n'), { gapMs: 30_000 }));
    const capped = expect(runTranslation(job())).rejects.toMatchObject({ code: 'timeout' });
    await vi.advanceTimersByTimeAsync(301_000);
    await capped;
  });

  it('passes on progress for text, never for a lookup', async () => {
    const progress: string[] = [];
    const onProgress = (text: string) => void progress.push(text);
    const end = { type: 'message_delta', delta: { stop_reason: 'end_turn' } };
    const text = (value: string) => ({ type: 'content_block_delta', delta: { type: 'text_delta', text: value } });

    mockFetch(streamResponse(sse(text('{"meanings":'), text('["selam"]}'), end), { gapMs: 60 }));
    expect((await runTranslation(job({ text: 'hello', onProgress }))).text).toBe('selam');
    expect(progress).toEqual([]);

    mockFetch(streamResponse(sse(text('Mer'), text('haba'), text(' dünya'), end), { gapMs: 60 }));
    await runTranslation(job({ onProgress }));
    expect(progress).toEqual(['Mer', 'Merhaba', 'Merhaba dünya']);
  });

  it('decodes characters split across network chunks', async () => {
    const bytes = new TextEncoder().encode(
      sse(
        { type: 'content_block_delta', delta: { type: 'text_delta', text: 'günaydın 🌍' } },
        { type: 'message_delta', delta: { stop_reason: 'end_turn' } }
      ).join('')
    );
    mockFetch(streamResponse([...bytes].map((byte) => Uint8Array.of(byte))));
    expect((await runTranslation(job())).text).toBe('günaydın 🌍');
  });

  it('refuses a malformed saved key without calling anyone', async () => {
    const http = mockFetch();
    await expect(runTranslation(job({ apiKey: 'sk-anahtarım-0123456789' }))).rejects.toMatchObject({ code: 'auth' });
    expect(http.fetchMock).not.toHaveBeenCalled();
  });
});

describe('validateApiKey', () => {
  it.each(['gemini', 'openai', 'claude', 'openrouter'] satisfies ApiProviderType[])('accepts a working %s key', async (provider) => {
    mockFetch(errorResponse(200, {}));
    expect(await validateApiKey(provider, KEY)).toEqual({ valid: true });
  });

  it('tells a rejected key from being offline', async () => {
    mockFetch(errorResponse(401, { error: { message: 'bad key' } }), new TypeError('Failed to fetch'));
    expect(await validateApiKey('claude', KEY)).toMatchObject({ valid: false, errorCode: 'auth' });
    expect(await validateApiKey('claude', KEY)).toMatchObject({ valid: false, errorCode: 'network' });
  });

  it('does not send what cannot be a key', async () => {
    const http = mockFetch();
    expect(await validateApiKey('claude', '')).toMatchObject({ errorCode: 'no-api-key' });
    expect(await validateApiKey('claude', 'my secret key with spaces')).toMatchObject({ errorCode: 'auth' });
    expect(http.fetchMock).not.toHaveBeenCalled();
  });
});
