/** The worker's end of the port in `shared/translate-client.ts`. */

import {
  PING_INTERVAL_MS,
  type TranslatePortMessage,
  type TranslatePortRequest
} from '@/shared/translate-client';
import { cancelled } from './failure';
import { isExtensionPage, isOwnSender, resolveOrigin } from './sender';
import { translate } from './translate';

export function serveTranslatePort(port: chrome.runtime.Port): void {
  if (!isOwnSender(port.sender)) {
    port.disconnect();
    return;
  }

  const controller = new AbortController();
  let started = false;

  const send = (message: TranslatePortMessage) => {
    if (!controller.signal.aborted) port.postMessage(message);
  };
  // Tells the client we are alive, and keeps the browser from stopping the worker.
  const ping = setInterval(() => send({ type: 'ping' }), PING_INTERVAL_MS);

  port.onDisconnect.addListener(() => {
    void chrome.runtime.lastError;
    clearInterval(ping);
    controller.abort(cancelled());
  });

  port.onMessage.addListener((message: TranslatePortRequest) => {
    if (message?.type !== 'start' || started) return;
    started = true;

    // A content script runs next to an untrusted page and only ever needs to say
    // what was selected; which account pays for it is not its decision.
    const fromWebPage = !isExtensionPage(port.sender);
    const request = fromWebPage ? { text: message.payload?.text } : message.payload;

    void translate(request, {
      fromWebPage,
      origin: resolveOrigin(port.sender),
      signal: controller.signal,
      onProgress: (text) => send({ type: 'progress', text })
    }).then((response) => {
      clearInterval(ping);
      send({ type: 'finish', response });
    });
  });
}
