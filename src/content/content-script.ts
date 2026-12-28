/**
 * Content script entry point.
 *
 * The worker also injects this file into tabs that were already open, so it can
 * land on a page that has a copy: a working one, which stays, or one orphaned
 * by an extension update, which has to go or the user would see two buttons.
 */

import { startApp } from './app';
import { isExtensionAlive } from './extension';

const TAKEOVER_EVENT = 'polyglot-takeover';

/** Only visible to this build's isolated world, not to the page. */
const world = globalThis as typeof globalThis & { __polyglotRunning?: () => boolean };

if (!world.__polyglotRunning?.()) {
  world.__polyglotRunning = isExtensionAlive;

  // An orphan lives in another isolated world, so an event is the only way to
  // reach it. A page that is still loading has none, and need not see this.
  if (document.readyState === 'complete') window.dispatchEvent(new Event(TAKEOVER_EVENT));

  const stop = startApp();
  window.addEventListener(TAKEOVER_EVENT, function onTakeover() {
    // The page can send this too; it means nothing to a copy that still works.
    if (isExtensionAlive()) return;
    window.removeEventListener(TAKEOVER_EVENT, onTakeover);
    stop();
  });
}
