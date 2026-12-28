/**
 * Decides when to translate and what the user sees meanwhile.
 *
 * There is at most one job. Starting another or dismissing the card replaces it,
 * and anything still arriving for a job that is no longer current is ignored.
 */

import { MAX_SELECTION_LENGTH } from '@/shared/constants';
import { describeError, errorAction } from '@/shared/i18n';
import { startTranslation } from '@/shared/translate-client';
import type {
  ExtensionMessage,
  PublicSettings,
  ShowTranslationUiPayload,
  TranslationResponsePayload
} from '@/shared/types';
import { openCard, type Card, type CardError } from './card';
import { applySettings, currentSettings, isExtensionAlive, refreshSettings, tell } from './extension';
import { hideNotice, showNotice } from './notice';
import { readSelection, type Selected } from './selection';
import { getStrings } from './strings';
import {
  hideTriggerButton,
  isTriggerButtonShown,
  moveTriggerButton,
  showTriggerButton,
  triggerButtonOwns
} from './trigger-button';

const SELECTION_DEBOUNCE_MS = 180;

interface Job {
  selected: Selected;
  card: Card | null;
  loading: boolean;
  /** The side panel shows this one, so there is no card unless something goes wrong. */
  hidden: boolean;
  cancel: () => void;
}

let job: Job | null = null;
/** What the trigger button currently on screen stands for. */
let offered: Selected | null = null;

/* -------------------------------------------------------------------------- */
/* Translating                                                                 */
/* -------------------------------------------------------------------------- */

async function translate(selected: Selected, focusCard: boolean): Promise<void> {
  // The same request again while it is still running: nothing to restart. The side
  // panel may be the one showing it.
  if (job?.loading && job.selected.text === selected.text) return;

  dismiss();
  const mine: Job = { selected, card: null, loading: true, hidden: false, cancel: () => undefined };
  job = mine;
  await run(mine, focusCard);
}

async function run(mine: Job, focusCard: boolean): Promise<void> {
  const isCurrent = () => job === mine;
  mine.loading = true;
  mine.card?.showLoading();

  if (mine.selected.text.length > MAX_SELECTION_LENGTH) {
    finish(mine, { success: false, errorCode: 'too-long' }, focusCard);
    return;
  }

  let partial = '';
  const { response, cancel } = startTranslation({ text: mine.selected.text }, (text) => {
    partial = text;
    if (isCurrent()) mine.card?.showProgress(text);
  });
  mine.cancel = cancel;

  const settings = await refreshSettings();
  if (!isCurrent()) return;

  mine.hidden = !mine.card && settings.preferences.displayMode === 'sidepanel' && settings.sidePanelOpen;
  if (!mine.hidden && !mine.card) {
    mine.card = cardFor(mine, focusCard);
    mine.card.showLoading();
    mine.card.showProgress(partial);
  }

  const answer = await response;
  if (!isCurrent()) return;

  if (mine.hidden && answer.success) {
    // The panel may have been closed since, and then nothing would show the result.
    const { sidePanelOpen } = await refreshSettings();
    if (!isCurrent()) return;
    if (sidePanelOpen) {
      job = null;
      return;
    }
  }
  finish(mine, answer, focusCard);
}

function finish(mine: Job, answer: TranslationResponsePayload, focusCard: boolean): void {
  mine.loading = false;
  mine.hidden = false;
  mine.card ??= cardFor(mine, focusCard);
  if (answer.success && answer.result) mine.card.showResult(answer.result);
  else mine.card.showError(explain(mine, answer));
}

function explain(mine: Job, answer: TranslationResponsePayload): CardError {
  const { language } = currentSettings().preferences;
  const t = getStrings(language);

  if (!isExtensionAlive()) {
    return {
      title: t.staleTitle,
      hint: t.staleHint,
      action: { label: t.reloadPage, run: () => window.location.reload() }
    };
  }

  const code = answer.errorCode ?? 'unknown';
  const retry = { label: t.retry, run: () => void run(mine, false) };
  const settings = {
    label: t.openSettings,
    run: () => {
      tell({ type: 'OPEN_OPTIONS_PAGE', payload: {} });
      // Back from Settings, trying again is the only thing left to do here.
      mine.card?.showError({ ...error, action: retry });
    }
  };
  const action = { retry, settings, none: undefined }[errorAction(code)];
  const error: CardError = { ...describeError(language, code, answer.provider), detail: answer.error, action };
  return error;
}

function cardFor(mine: Job, focusCard: boolean): Card {
  const { theme, language, defaultTargetLang } = currentSettings().preferences;
  const rect = mine.selected.rect();
  const card = openCard({
    source: mine.selected.text,
    targetLang: defaultTargetLang,
    theme,
    language,
    position: rect
      ? { x: rect.left, y: rect.bottom + 10 }
      : { x: window.innerWidth / 2 - 200, y: Math.max(24, window.innerHeight / 2 - 180) },
    near: mine.selected.node,
    onClose: dismiss
  });
  if (focusCard) card.focus();
  return card;
}

/** Cancels whatever is running and takes everything of ours off the page. */
function dismiss(): void {
  const previous = job;
  job = null;
  previous?.cancel();
  previous?.card?.close();
  hideOffer();
  hideNotice();
}

/* -------------------------------------------------------------------------- */
/* Offering the button                                                         */
/* -------------------------------------------------------------------------- */

function offer(selected: Selected | null): void {
  const { enableFloatingButton, language } = currentSettings().preferences;
  const rect = selected?.rect();
  const alreadyTranslating =
    (job?.loading || job?.card) && job.selected.text === selected?.text;

  if (
    !selected ||
    !rect ||
    !enableFloatingButton ||
    alreadyTranslating ||
    selected.text.length > MAX_SELECTION_LENGTH
  ) {
    hideOffer();
    return;
  }

  offered = selected;
  showTriggerButton({
    rect,
    near: selected.node,
    language,
    label: getStrings(language).translateSelection,
    onTrigger: (byKeyboard) => void translate(selected, byKeyboard)
  });
}

function hideOffer(): void {
  offered = null;
  hideTriggerButton();
}

function followSelection(): void {
  if (!isTriggerButtonShown()) return;
  const rect = offered?.rect();
  const onScreen =
    rect &&
    rect.bottom >= 0 &&
    rect.top <= window.innerHeight &&
    rect.right >= 0 &&
    rect.left <= window.innerWidth;
  if (onScreen) moveTriggerButton(rect);
  else hideOffer();
}

function translateFromShortcut(): void {
  const selected = readSelection() ?? offered;
  if (selected) {
    void translate(selected, true);
    return;
  }
  const { language } = currentSettings().preferences;
  const t = getStrings(language);
  const inFrame = document.activeElement instanceof HTMLIFrameElement;
  showNotice(inFrame ? t.selectionInFrame : t.nothingSelected, language);
}

function translateFromMenu(text: string): void {
  // The menu hands over the text without its line breaks, or text from inside a
  // frame. The selection on the page is better, if it is the same one.
  const selected = readSelection();
  const squash = (value: string) => value.replace(/\s+/g, '');
  const same = selected && squash(selected.text) === squash(text);
  void translate(same ? selected : { text: text.trim(), rect: () => null, node: null }, false);
}

/* -------------------------------------------------------------------------- */
/* Wiring                                                                      */
/* -------------------------------------------------------------------------- */

/** Starts listening. Returns a function that undoes everything. */
export function startApp(): () => void {
  const listeners = new AbortController();
  const { signal } = listeners;
  let selectionTimer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;

  const isOurs = (event: Event) => triggerButtonOwns(event) || Boolean(job?.card?.owns(event));

  // The page can dispatch any event it likes, but it cannot make one trusted.
  function listen<K extends keyof WindowEventMap>(
    type: K,
    handler: (event: WindowEventMap[K]) => void,
    passive = false
  ): void {
    // Capture on window, so pages that stop propagation do not switch us off.
    window.addEventListener(type, (event) => event.isTrusted && handler(event), {
      capture: true,
      passive,
      signal
    });
  }

  function checkSelectionSoon(pointer?: { x: number; y: number }): void {
    clearTimeout(selectionTimer);
    selectionTimer = setTimeout(() => offer(readSelection(pointer)), SELECTION_DEBOUNCE_MS);
  }

  function onMessage(
    message: ExtensionMessage,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: unknown) => void
  ): void {
    switch (message?.type) {
      case 'PUBLIC_SETTINGS_CHANGED': {
        applySettings(message.payload as PublicSettings);
        const { theme, enableFloatingButton } = currentSettings().preferences;
        job?.card?.setTheme(theme);
        if (!enableFloatingButton) hideOffer();
        return;
      }
      case 'SHOW_TRANSLATION_UI':
        sendResponse({ received: true });
        translateFromMenu((message.payload as ShowTranslationUiPayload).text);
        return;
      case 'TRANSLATE_SELECTION_COMMAND':
        sendResponse({ received: true });
        translateFromShortcut();
    }
  }

  chrome.runtime.onMessage.addListener(onMessage);
  void refreshSettings();

  listen('mouseup', (event) => {
    if (!isOurs(event)) checkSelectionSoon({ x: event.clientX, y: event.clientY });
  });

  listen('keyup', (event) => {
    if (isOurs(event)) return;
    // Shift+arrows and Ctrl/Cmd+A change a selection. A bare "a" is just typing.
    const selectAll = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a';
    if (event.shiftKey || event.key === 'Shift' || selectAll) checkSelectionSoon();
  });

  listen('mousedown', (event) => {
    if (isOurs(event)) return;
    hideOffer();
    hideNotice();
    if (job?.card && !job.loading) dismiss();
  });

  listen('keydown', (event) => {
    if (event.key !== 'Escape' || event.isComposing) return;
    const inCard = isOurs(event);
    // A job the side panel is showing has nothing on this page to dismiss.
    if (job?.hidden) hideOffer();
    else dismiss();
    // Escape pressed inside the card is about the card, not the page's dialog.
    if (inCard) event.stopImmediatePropagation();
  });

  const onViewportChange = () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      followSelection();
    });
  };
  // Capture also catches scrolling inside nested containers.
  listen('scroll', onViewportChange, true);
  listen('resize', onViewportChange, true);

  return () => {
    listeners.abort();
    clearTimeout(selectionTimer);
    cancelAnimationFrame(frame);
    dismiss();
    try {
      chrome.runtime.onMessage.removeListener(onMessage);
    } catch {
      /* the extension this script belonged to is gone */
    }
  };
}
