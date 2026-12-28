/** One-shot requests from extension pages and content scripts. */

import {
  API_PROVIDER_IDS,
  DEFAULT_PREFERENCES,
  LOCAL_PROVIDER_IDS,
  isLocalProvider,
  isProviderType,
  modelProbe
} from '@/shared/constants';
import { errorMessage, reportError } from '@/shared/logger';
import type {
  ApiProviderType,
  ExtensionMessage,
  LocalModelsResponse,
  LocalProviderType,
  MessageType,
  ModelCheckResult,
  OpenSidePanelPayload,
  ValidateModelPayload,
  ValidationResult
} from '@/shared/types';
import { validateApiKey } from './api/validate';
import { getLocalModels, getLocalStatus, noteLocalOutcome } from './bridge/status';
import { toFailure } from './failure';
import { publicSettingsFor } from './public-settings';
import { takeRequest } from './rate-limit';
import { runTranslation } from './run-translation';
import { isExtensionPage, isOwnSender } from './sender';
import { openSidePanel } from './side-panel';

type Handler = (payload: unknown, sender: chrome.runtime.MessageSender) => unknown;

/** Open to content scripts too, so nothing here may reveal keys or history. */
const PUBLIC_HANDLERS: Partial<Record<MessageType, Handler>> = {
  GET_PUBLIC_SETTINGS: (_payload, sender) => publicSettingsFor(sender.tab?.windowId),

  OPEN_OPTIONS_PAGE: () => {
    chrome.runtime.openOptionsPage();
    return { success: true };
  },

  // Runs synchronously up to the browser call, which needs the sender's click.
  OPEN_SIDE_PANEL: async (payload, sender) => {
    const { windowId } = (payload ?? {}) as OpenSidePanelPayload;
    return { success: await openSidePanel(sender.tab?.windowId ?? windowId) };
  }
};

const PAGE_HANDLERS: Partial<Record<MessageType, Handler>> = {
  VALIDATE_API_KEY: (payload) => checkKey(payload as { provider: ApiProviderType; apiKey: string }),
  VALIDATE_MODEL: (payload) => checkModel(payload as ValidateModelPayload),
  GET_LOCAL_STATUS: (payload) =>
    getLocalStatus(Boolean((payload as { refresh?: boolean } | undefined)?.refresh)),
  GET_LOCAL_MODELS: (payload) => listLocalModels((payload as { provider: LocalProviderType }).provider)
};

export function handleMessage(
  message: ExtensionMessage,
  sender: chrome.runtime.MessageSender,
  sendResponse: (response: unknown) => void
): boolean {
  if (!isOwnSender(sender)) return false;

  const type = message?.type;
  const handler = PUBLIC_HANDLERS[type] ?? (isExtensionPage(sender) ? PAGE_HANDLERS[type] : undefined);
  if (!handler) {
    // Broadcasts of ours have no handler either; only refusals get an answer.
    if (type in PAGE_HANDLERS) sendResponse({ error: 'Only extension pages may ask for this.' });
    return false;
  }

  // Called right here, not after a tick: opening the side panel depends on it.
  let result: unknown;
  try {
    result = handler(message.payload, sender);
  } catch (error) {
    result = Promise.reject(error);
  }
  Promise.resolve(result).then(sendResponse, (error: unknown) => {
    reportError(type, error);
    sendResponse({ error: errorMessage(error) });
  });
  return true;
}

async function checkKey(request: {
  provider: ApiProviderType;
  apiKey: string;
}): Promise<ValidationResult> {
  if (!API_PROVIDER_IDS.includes(request.provider)) {
    return { valid: false, errorCode: 'unknown', error: 'Unknown provider.' };
  }
  if (!takeRequest('check-key', request.provider)) {
    return { valid: false, errorCode: 'rate-limited', error: 'Too many key checks in one minute.' };
  }
  return validateApiKey(request.provider, String(request.apiKey ?? '').trim());
}

/**
 * Try a model on a real, tiny translation. Being listed proves little: a model can
 * be retired, missing from the user's plan, or refuse the shape of our request.
 */
async function checkModel(request: ValidateModelPayload): Promise<ModelCheckResult> {
  const { provider } = request;
  if (!isProviderType(provider)) {
    return { ok: false, errorCode: 'unknown', error: 'Unknown provider.' };
  }
  if (!takeRequest('probe-model', provider)) {
    return { ok: false, errorCode: 'rate-limited', error: 'Too many model checks in one minute.' };
  }

  const local = isLocalProvider(provider);
  const targetLang = request.targetLang || DEFAULT_PREFERENCES.defaultTargetLang;
  try {
    const output = await runTranslation({
      provider,
      model: request.model?.trim() ?? '',
      apiKey: request.apiKey?.trim(),
      text: modelProbe(targetLang).text,
      targetLang,
      signal: new AbortController().signal
    });
    if (local) await noteLocalOutcome(provider);
    return { ok: true, sample: output.text };
  } catch (error) {
    const failure = toFailure(error);
    if (local) await noteLocalOutcome(provider, failure);
    return { ok: false, errorCode: failure.code, error: failure.message };
  }
}

async function listLocalModels(provider: LocalProviderType): Promise<LocalModelsResponse> {
  if (!LOCAL_PROVIDER_IDS.includes(provider)) {
    return { models: [], errorCode: 'unknown', error: 'Unknown provider.' };
  }
  return getLocalModels(provider);
}
