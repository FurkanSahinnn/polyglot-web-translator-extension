/** What the popup and the side panel need on top of the basic `chrome` fake. */
import { act, render, waitFor } from '@testing-library/react';
import { createElement, type ComponentType } from 'react';
import { expect, vi } from 'vitest';
import type {
  ExtensionMessage,
  TranslateRequest,
  TranslationResponsePayload,
  TranslationResult
} from '@/shared/types';
import { installChromeFake, type FakePort } from './chrome-fake';

/** One translation the page asked for, played by the test in place of the worker. */
export interface FakeTranslation {
  payload: TranslateRequest;
  progress: (text: string) => Promise<void>;
  finish: (response: TranslationResponsePayload) => Promise<void>;
  cancelled: () => boolean;
}

export function installPageFake(stored: Record<string, unknown>) {
  const { chrome: base, data } = installChromeFake(stored);
  const window = { id: 7, incognito: false };
  const session: Record<string, unknown> = {};
  const translations: FakeTranslation[] = [];
  const panelPorts: Array<{ port: FakePort; messages: unknown[] }> = [];

  const chrome = Object.assign(base, {
    windows: { getCurrent: vi.fn((callback: (w: unknown) => void) => callback({ ...window })) },
    sidePanel: {},
    tabs: Object.assign(base.tabs, { create: vi.fn(async () => undefined) }),
    storage: Object.assign(base.storage, {
      session: {
        get: vi.fn(async (key: string) => (key in session ? { [key]: session[key] } : {})),
        set: vi.fn(async (items: Record<string, unknown>) => void Object.assign(session, items))
      }
    })
  });

  const deliver = async (port: FakePort, message: unknown) => {
    await act(async () => {
      port.postMessage(message);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  };

  const connect = base.runtime.connect.getMockImplementation()!;
  chrome.runtime.connect.mockImplementation((info) => {
    const near = connect(info);
    if (info.name === 'polyglot-sidepanel') {
      const record = { port: near.peer, messages: [] as unknown[] };
      near.peer.onMessage.addListener((message: unknown) => record.messages.push(message));
      panelPorts.push(record);
      return near;
    }
    const post = near.postMessage;
    near.postMessage = (message: unknown) => {
      translations.push({
        payload: (message as { payload: TranslateRequest }).payload,
        progress: (text) => deliver(near.peer, { type: 'progress', text }),
        finish: (response) => deliver(near.peer, { type: 'finish', response }),
        cancelled: () => near.closed
      });
      post(message);
    };
    return near;
  });

  return {
    chrome,
    data,
    session,
    window,
    translations,
    panelPorts,
    /** Payloads of the messages of one type sent to the worker so far. */
    sent: (type: ExtensionMessage['type']) =>
      chrome.runtime.sendMessage.mock.calls
        .map(([message]) => message as ExtensionMessage)
        .filter((message) => message.type === type)
        .map((message) => message.payload),
    /** A message from the worker to every page. */
    broadcast: (message: ExtensionMessage) =>
      act(async () => void chrome.runtime.onMessage.emit(message))
  };
}

/** `load` must import the page, whose modules hold on to the `chrome` they first saw. */
export async function renderPage(load: () => Promise<ComponentType>) {
  vi.resetModules();
  const view = render(createElement(await load()));
  await waitFor(() => expect(document.querySelector('main')).not.toBeNull());
  return view;
}

export function result(fields: Partial<TranslationResult>): TranslationResponsePayload {
  return {
    success: true,
    provider: 'gemini',
    result: {
      translation: 'Merhaba.',
      provider: 'gemini',
      model: 'flash',
      timestamp: Date.now(),
      ...fields
    }
  };
}
