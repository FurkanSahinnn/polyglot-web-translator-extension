import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_PROVIDER_IDS } from '@/shared/constants';
import type { ProviderCheck, UserPreferences } from '@/shared/types';
import type { ApiConnections } from '@/options/api-connections';
import { installChromeFake } from '../support/chrome-fake';

const KEY_WAIT = { timeout: 3_000 };
const KEYS = { openai: 'sk-openai-000001', gemini: 'AIza-gemini-000001', claude: 'sk-ant-000001' };

type Reply = Record<string, unknown>;
interface Request {
  type: string;
  payload: { provider: string; apiKey: string; model: string };
}

/** A worker that accepts every key and model unless told otherwise. */
let answer: (request: Request) => Reply | Promise<Reply>;
let requests: Request[];
let store: Record<string, unknown>;
let connections: ApiConnections;
let stop: () => void;

const accept = ({ type }: Request): Reply =>
  type === 'VALIDATE_API_KEY' ? { valid: true } : { ok: true, sample: 'Merhaba' };

async function open(initial: Record<string, unknown>) {
  const { chrome, data } = installChromeFake(initial);
  store = data;
  chrome.runtime.sendMessage.mockImplementation(((
    message: Request,
    callback: (response: unknown) => void
  ) => {
    requests.push(message);
    void Promise.resolve(answer(message)).then(callback);
  }) as never);
  // The modules hold on to the `chrome` they were loaded with.
  vi.resetModules();
  const { ApiConnections } = await import('@/options/api-connections');
  const { adoptAsFirstDefault } = await import('@/options/default-provider');
  connections = new ApiConnections((provider) => void adoptAsFirstDefault(provider));
  stop = connections.start();
}

function serveModels(ids: string[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.includes('googleapis')) {
        const models = ids.map((id) => ({
          name: `models/${id}`,
          supportedGenerationMethods: ['generateContent']
        }));
        return new Response(JSON.stringify({ models }));
      }
      return new Response(JSON.stringify({ data: ids.map((id) => ({ id })) }));
    })
  );
}

const of = (provider: 'openai' | 'gemini' | 'claude') =>
  connections.getSnapshot().providers[provider];
const preferences = () => store.preferences as UserPreferences;
const probed = () =>
  requests.filter((r) => r.type === 'VALIDATE_MODEL').map((r) => r.payload.model);
const settled = () =>
  vi.waitFor(() => {
    const state = connections.getSnapshot();
    expect(state.loaded).toBe(true);
    for (const id of API_PROVIDER_IDS) {
      const { keyStatus, modelStatus, modelsLoading } = state.providers[id];
      expect([keyStatus, modelStatus, modelsLoading]).not.toContain('checking');
      expect(modelsLoading).toBe(false);
    }
  });
const passed = (key: string, model: string): ProviderCheck => ({
  keyFingerprint: key.slice(-6),
  keyValid: true,
  model,
  modelValid: true,
  sample: 'Selam',
  checkedAt: Date.now()
});

beforeEach(() => {
  requests = [];
  answer = accept;
  serveModels(['gpt-6-luna', 'gpt-5.4-mini', 'gpt-6-sol']);
});
afterEach(() => stop());

describe('saved choices', () => {
  it('trusts a recent check and asks nobody', async () => {
    await open({
      apiKeys: { openai: KEYS.openai },
      preferences: { selectedModels: { openai: 'gpt-6-luna' } },
      dynamicModels: { openai: [{ value: 'gpt-6-luna', label: 'gpt-6-luna' }] },
      providerChecks: { openai: passed(KEYS.openai, 'gpt-6-luna') }
    });
    await settled();
    expect(of('openai')).toMatchObject({ keyStatus: 'valid', modelStatus: 'valid', sample: 'Selam' });
    expect(requests).toEqual([]);
  });

  it('keeps the other providers’ models when one of them changes', async () => {
    await open({
      apiKeys: { openai: KEYS.openai },
      preferences: {
        theme: 'dark',
        selectedModels: { claude: 'claude-haiku-5-5', 'codex-cli': 'gpt-6-luna' },
        modelSelection: { claude: 'manual' }
      }
    });
    await settled();
    connections.setModel('openai', 'gpt-6-sol');
    await vi.waitFor(() => expect(preferences().selectedModels.openai).toBe('gpt-6-sol'));
    expect(preferences()).toMatchObject({
      theme: 'dark',
      selectedModels: { claude: 'claude-haiku-5-5', 'codex-cli': 'gpt-6-luna' },
      modelSelection: { claude: 'manual', openai: 'manual' }
    });
  });
});

describe('a model the user pinned', () => {
  const pinned = (model: string) => ({
    apiKeys: { openai: KEYS.openai },
    preferences: {
      defaultProvider: 'openai',
      selectedModels: { openai: model },
      modelSelection: { openai: 'manual' }
    }
  });

  it('is still used after Settings has checked it on opening', async () => {
    await open(pinned('gpt-5.4-mini'));
    await settled();
    expect(probed()).toEqual(['gpt-5.4-mini']);
    expect(of('openai')).toMatchObject({ mode: 'manual', model: 'gpt-5.4-mini' });
    expect(preferences().selectedModels.openai).toBe('gpt-5.4-mini');
  });

  it('is reported, not replaced, when it was retired', async () => {
    answer = (request) =>
      request.type === 'VALIDATE_MODEL' ? { ok: false, errorCode: 'model-unavailable' } : accept(request);
    await open(pinned('gpt-4-old'));
    await settled();
    expect(probed()).toEqual(['gpt-4-old']);
    expect(of('openai')).toMatchObject({
      model: 'gpt-4-old',
      modelStatus: 'failed',
      modelProblem: { code: 'model-unavailable' }
    });
    expect(of('openai').switchedFrom).toBeUndefined();
    expect(preferences().selectedModels.openai).toBe('gpt-4-old');
  });

  it('is not overwritten by an automatic pick that was still running', async () => {
    let release = () => {};
    answer = (request) =>
      request.type === 'VALIDATE_MODEL' && request.payload.model === 'gpt-6-luna'
        ? new Promise((resolve) => (release = () => resolve({ ok: true })))
        : accept(request);
    await open({
      apiKeys: { openai: KEYS.openai },
      preferences: { selectedModels: { openai: 'gpt-6-luna' } }
    });
    await vi.waitFor(() => expect(probed()).toEqual(['gpt-6-luna']));
    connections.setModel('openai', 'gpt-6-sol');
    release();
    await settled();
    expect(of('openai').model).toBe('gpt-6-sol');
    expect(preferences().selectedModels.openai).toBe('gpt-6-sol');
  });
});

describe('automatic mode', () => {
  const onOldModel = {
    apiKeys: { openai: KEYS.openai },
    preferences: { defaultProvider: 'openai', selectedModels: { openai: 'gpt-5.4-mini' } }
  };
  const retired = (request: Request): Reply =>
    request.payload.model === 'gpt-5.4-mini'
      ? { ok: false, errorCode: 'model-unavailable' }
      : accept(request);

  it('moves off a retired model on opening and says so', async () => {
    answer = retired;
    await open(onOldModel);
    await settled();
    expect(of('openai')).toMatchObject({
      model: 'gpt-6-luna',
      switchedFrom: 'gpt-5.4-mini',
      modelStatus: 'valid'
    });
    await vi.waitFor(() => expect(preferences().selectedModels.openai).toBe('gpt-6-luna'));
  });

  it('does the same when a translation finds out while Settings is open', async () => {
    await open({ ...onOldModel, providerChecks: { openai: passed(KEYS.openai, 'gpt-5.4-mini') } });
    await settled();
    expect(of('openai').modelStatus).toBe('valid');

    answer = retired;
    // What the worker writes: the same check, disproven and without its date.
    const check = passed(KEYS.openai, 'gpt-5.4-mini');
    delete check.checkedAt;
    chrome.storage.local.set({ providerChecks: { openai: { ...check, modelValid: false } } });
    await vi.waitFor(() => expect(of('openai').switchedFrom).toBe('gpt-5.4-mini'));
    expect(of('openai').model).toBe('gpt-6-luna');
  });

  it.each([
    'network',
    // The replacement would probably work, and might cost more.
    'rate-limited',
    'provider-error'
  ])('stays on the model when the check failed with %s', async (errorCode) => {
    answer = (request) =>
      request.payload.model === 'gpt-5.4-mini' ? { ok: false, errorCode } : accept(request);
    await open(onOldModel);
    await settled();
    expect(probed()).toEqual(['gpt-5.4-mini']);
    expect(of('openai').model).toBe('gpt-5.4-mini');
    expect(of('openai').switchedFrom).toBeUndefined();
    expect(preferences().selectedModels.openai).toBe('gpt-5.4-mini');
  });
});

describe('the default provider', () => {
  it('is not taken from one that is still being checked', async () => {
    let release = () => {};
    answer = (request) =>
      request.type === 'VALIDATE_API_KEY' && request.payload.provider === 'openai'
        ? new Promise((resolve) => (release = () => resolve({ valid: true })))
        : accept(request);
    await open({
      apiKeys: { openai: KEYS.openai, claude: KEYS.claude },
      preferences: { defaultProvider: 'openai' }
    });
    await vi.waitFor(() => expect(of('claude').modelStatus).toBe('valid'));
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(preferences().defaultProvider).toBe('openai');
    release();
    await settled();
    expect(preferences().defaultProvider).toBe('openai');
  });

  it('is not taken from a local tool either', async () => {
    await open({ apiKeys: { claude: KEYS.claude }, preferences: { defaultProvider: 'codex-cli' } });
    await settled();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(preferences().defaultProvider).toBe('codex-cli');
  });

  it('becomes the first provider that works when none was ever set up', async () => {
    await open({ apiKeys: { openai: KEYS.openai } });
    await settled();
    await vi.waitFor(() => expect(preferences().defaultProvider).toBe('openai'));
  });
});

describe('pasting a key', () => {
  it('ignores the answer for a key that has been replaced', async () => {
    const answers: Record<string, (reply: Reply) => void> = {};
    answer = (request) =>
      request.type === 'VALIDATE_API_KEY'
        ? new Promise((resolve) => (answers[request.payload.apiKey] = resolve))
        : accept(request);
    await open({});
    await vi.waitFor(() => expect(connections.getSnapshot().loaded).toBe(true));

    connections.setKey('openai', 'sk-first-key-0001');
    await vi.waitFor(() => expect(answers['sk-first-key-0001']).toBeDefined(), KEY_WAIT);
    connections.setKey('openai', 'sk-second-key-002');
    // The first key is refused only now, after the second one was pasted.
    answers['sk-first-key-0001']({ valid: false, errorCode: 'auth' });
    await vi.waitFor(() => expect(answers['sk-second-key-002']).toBeDefined(), KEY_WAIT);
    expect(of('openai')).toMatchObject({ key: 'sk-second-key-002', keyStatus: 'checking' });

    answers['sk-second-key-002']({ valid: true });
    await settled();
    expect(of('openai')).toMatchObject({ keyStatus: 'valid', keyProblem: undefined });
    expect(store.apiKeys).toEqual({ openai: 'sk-second-key-002' });
  });

  it('does not call a key rejected because the check could not be made', async () => {
    answer = () => ({ valid: false, errorCode: 'network', error: 'Failed to fetch' });
    await open({ apiKeys: { openai: KEYS.openai } });
    await settled();
    expect(of('openai')).toMatchObject({ keyStatus: 'unknown', keyProblem: { code: 'network' } });

    answer = () => ({ valid: false, errorCode: 'auth' });
    connections.recheck('openai');
    await settled();
    expect(of('openai').keyStatus).toBe('rejected');
  });
});
