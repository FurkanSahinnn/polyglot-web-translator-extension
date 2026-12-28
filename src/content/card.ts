/**
 * The translation card.
 *
 * One card serves one request from its first loading state to its result. It
 * knows nothing about workers or settings; `app.ts` tells it what to show.
 */

import { interpolate, type ErrorText, type LanguageCode } from '@/shared/i18n';
import { PROVIDERS } from '@/shared/constants';
import type { DictionaryEntry, TranslationResult, UserPreferences } from '@/shared/types';
import { copyText } from './clipboard';
import { CARD_STYLES } from './card-styles';
import { el, glyph, type GlyphName } from './dom';
import { revealPrivateText, selectWhilePressed, setPrivateText } from './private-text';
import { clamp } from './selection';
import { getStrings, type Strings } from './strings';
import { createSurface } from './surface';

const EDGE = 12;
const SOURCE_PREVIEW_LIMIT = 180;
const SHOW_ELAPSED_AFTER_S = 3;
const COPY_FEEDBACK_MS = 1800;

export interface CardOptions {
  source: string;
  targetLang: string;
  language: LanguageCode;
  theme: UserPreferences['theme'];
  /** Preferred top-left corner; the card moves only as far as it must to fit. */
  position: { x: number; y: number };
  /** Where the selection was, so text inside a modal dialog gets a usable card. */
  near: Node | null;
  onClose: () => void;
}

export interface CardError extends ErrorText {
  /** Technical text behind the "Details" toggle. */
  detail?: string;
  action?: { label: string; run: () => void };
}

export interface Card {
  showLoading(): void;
  showProgress(text: string): void;
  showResult(result: TranslationResult): void;
  showError(error: CardError): void;
  setTheme(theme: UserPreferences['theme']): void;
  focus(): void;
  close(): void;
  owns(event: Event): boolean;
}

export function openCard(options: CardOptions): Card {
  const t = getStrings(options.language);
  const surface = createSurface(CARD_STYLES);
  const returnFocusTo = document.activeElement;

  let elapsedTimer: ReturnType<typeof setInterval> | undefined;
  /** The paragraph partial text is written into, once there is some. */
  let streamed: HTMLElement | null = null;
  let loading = false;

  const announcer = el('div', { class: 'announcer', role: 'status' });
  const closeButton = el(
    'button',
    { type: 'button', class: 'close', title: t.close, 'aria-label': t.close },
    glyph('close')
  );
  const header = el(
    'div',
    { class: 'header' },
    el('div', { class: 'title' }, glyph('logo'), t.title),
    el(
      'div',
      { class: 'header-actions' },
      el('span', { class: 'chip' }, t.languages[options.targetLang] ?? options.targetLang.toUpperCase()),
      closeButton
    )
  );
  const source = sourceBlock();
  const output = el('div', { class: 'output' });
  const body = el('div', { class: 'body' }, source.block, output);
  const footer = el('div', { class: 'footer' });
  const card = el(
    'div',
    {
      class: 'card',
      role: 'dialog',
      tabindex: '-1',
      lang: options.language,
      'aria-label': t.title,
      'data-theme': options.theme
    },
    header,
    body,
    footer,
    announcer
  );

  surface.onActivate(closeButton, options.onClose);
  surface.root.append(card);

  output.addEventListener('pointerdown', (event) => {
    if (!event.isTrusted || event.button !== 0 || loading || 'selecting' in card.dataset) return;
    card.dataset.selecting = '';
    revealPrivateText(output);
    selectWhilePressed(surface.root, event);
  });

  // Dragging the selected text away would cut the selecting short.
  output.addEventListener('dragstart', (event) => event.preventDefault());

  function announce(text: string): void {
    setPrivateText(announcer, text);
  }

  /* ------------------------------------------------------------- position */

  let desired = options.position;

  function place(): void {
    // Offset sizes, because the entrance animation scales the visual box.
    card.style.left = `${clamp(desired.x, EDGE, window.innerWidth - card.offsetWidth - EDGE)}px`;
    card.style.top = `${clamp(desired.y, EDGE, window.innerHeight - card.offsetHeight - EDGE)}px`;
  }

  const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
  resizeObserver?.observe(card);
  window.addEventListener('resize', place);
  makeDraggable();

  function makeDraggable(): void {
    let grip: { pointerId: number; x: number; y: number } | null = null;

    header.addEventListener('pointerdown', (event) => {
      // Capturing a press on the close button would swallow its click.
      if (event.button !== 0 || closeButton.contains(event.target as Node)) return;
      const rect = card.getBoundingClientRect();
      grip = { pointerId: event.pointerId, x: event.clientX - rect.left, y: event.clientY - rect.top };
      header.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    header.addEventListener('pointermove', (event) => {
      if (grip?.pointerId !== event.pointerId) return;
      desired = { x: event.clientX - grip.x, y: event.clientY - grip.y };
      place();
    });
    const release = () => {
      grip = null;
    };
    header.addEventListener('pointerup', release);
    header.addEventListener('pointercancel', release);
  }

  /* ------------------------------------------------------------- building */

  function button(label: string, onPress: () => void, primary = false, icon?: GlyphName): HTMLButtonElement {
    const node = el(
      'button',
      { type: 'button', class: primary ? 'button primary' : 'button' },
      icon && glyph(icon),
      label
    );
    surface.onActivate(node, onPress);
    return node;
  }

  function sourceBlock(): { block: HTMLElement; text: HTMLElement } {
    const full = options.source;
    // Ends on a whole word, in languages that put spaces between them.
    const short = `${full.slice(0, SOURCE_PREVIEW_LIMIT).replace(/\s+\S{1,30}$/, '').trimEnd()}…`;
    const isLong = full.length > SOURCE_PREVIEW_LIMIT;
    const text = el('p', { class: 'source-text', dir: 'auto', lang: '' }, isLong ? short : full);
    const block = el('div', { class: 'source' }, el('span', { class: 'eyebrow' }, t.sourceLabel), text);

    if (isLong) {
      const toggle = el(
        'button',
        { type: 'button', class: 'link', 'aria-expanded': 'false' },
        t.showMore
      );
      surface.onActivate(toggle, () => {
        const expand = toggle.getAttribute('aria-expanded') === 'false';
        toggle.setAttribute('aria-expanded', String(expand));
        toggle.textContent = expand ? t.showLess : t.showMore;
        text.textContent = expand ? full : short;
      });
      block.append(toggle);
    }
    return { block, text };
  }

  function resultText(text: string): HTMLElement {
    return setPrivateText(el('p', { class: 'result-text', lang: options.targetLang }), text);
  }

  function copyButton(text: string): HTMLButtonElement {
    let reset: ReturnType<typeof setTimeout> | undefined;
    const node = button(t.copy, () => {
      void copyText(text).then((copied) => {
        const label = copied ? t.copied : t.copyFailed;
        node.dataset.state = copied ? 'copied' : 'failed';
        node.replaceChildren(glyph(copied ? 'check' : 'alert'), label);
        announce(label);
        clearTimeout(reset);
        reset = setTimeout(() => {
          delete node.dataset.state;
          node.replaceChildren(glyph('copy'), t.copy);
        }, COPY_FEEDBACK_MS);
      });
    }, false, 'copy');
    return node;
  }

  /** Swaps the changing part of the card; focus stays in the card if it was there. */
  function render(content: Node[], footerContent: Node[], isLoading = false): void {
    clearInterval(elapsedTimer);
    loading = isLoading;
    delete card.dataset.selecting;
    const active = surface.root.activeElement;
    output.replaceChildren(...content);
    footer.replaceChildren(...footerContent);
    footer.hidden = footerContent.length === 0;
    surface.mount();
    if (active && !active.isConnected) card.focus({ preventScroll: true });
    place();
  }

  surface.mount(options.near);
  place();

  return {
    showLoading() {
      streamed = null;
      const elapsed = el('span', { class: 'elapsed', 'aria-hidden': 'true' });
      render(
        [el('div', { class: 'skeleton', 'aria-hidden': 'true' }, el('span'), el('span'), el('span'))],
        [
          el('span', { class: 'meta busy' }, t.translating, elapsed),
          button(t.cancel, options.onClose)
        ],
        true
      );
      announce(t.translating);

      const startedAt = Date.now();
      elapsedTimer = setInterval(() => {
        const seconds = Math.floor((Date.now() - startedAt) / 1000);
        if (seconds >= SHOW_ELAPSED_AFTER_S) elapsed.textContent = interpolate(t.elapsed, { seconds });
      }, 1000);
    },

    showProgress(text) {
      if (!text) return;
      if (!streamed) {
        streamed = resultText(text);
        output.replaceChildren(el('span', { class: 'eyebrow' }, t.translationLabel), streamed);
      } else {
        setPrivateText(streamed, text);
      }
      surface.mount();
    },

    showResult(result) {
      const { translation, dictionary, truncated, provider, model } = result;
      const name = PROVIDERS[provider]?.displayName ?? provider;
      if (isLanguageCode(result.detectedSourceLang)) source.text.lang = result.detectedSourceLang;

      const main = dictionary
        ? [dictionaryRows(dictionary, t, options.targetLang, source.text.lang)]
        : [el('span', { class: 'eyebrow' }, t.translationLabel), resultText(translation)];
      if (truncated) main.push(el('p', { class: 'truncated' }, t.dictionary.truncated));

      const meta = model ? `${name} · ${model}` : name;
      render(main, [setPrivateText(el('span', { class: 'meta', title: meta }), meta), copyButton(translation)]);
      announce(dictionary ? dictionary.meanings.join(', ') : translation);
    },

    showError({ title, hint, detail, action }) {
      const content = el(
        'div',
        { class: 'error-body' },
        el('p', { class: 'error-title' }, title),
        hint && el('p', { class: 'error-hint' }, hint)
      );
      const actions = el('div', { class: 'error-actions' });
      if (action) actions.append(button(action.label, action.run, true));
      if (detail) {
        const text = setPrivateText(el('p', { class: 'error-detail', lang: 'en', hidden: '' }), detail);
        const toggle = el(
          'button',
          { type: 'button', class: 'link', 'aria-expanded': 'false' },
          t.details
        );
        surface.onActivate(toggle, () => {
          text.hidden = !text.hidden;
          toggle.setAttribute('aria-expanded', String(!text.hidden));
        });
        actions.append(toggle);
        content.append(actions, text);
      } else if (action) {
        content.append(actions);
      }
      render([el('div', { class: 'error' }, glyph('alert'), content)], []);
      announce(`${title}. ${hint}`);
    },

    setTheme: (theme) => void (card.dataset.theme = theme),
    focus: () => card.focus({ preventScroll: true }),
    owns: surface.owns,

    close() {
      clearInterval(elapsedTimer);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', place);
      const hadFocus = surface.root.activeElement !== null;
      surface.remove();
      if (hadFocus && returnFocusTo instanceof HTMLElement && returnFocusTo.isConnected) {
        returnFocusTo.focus({ preventScroll: true });
      }
    }
  };
}

/** `detectedSourceLang` comes from a model, so it may be "auto" or a language name. */
function isLanguageCode(value: string | undefined): value is string {
  return Boolean(value && value !== 'auto' && /^[a-z]{2,3}(-[a-z0-9]+)*$/i.test(value));
}

/**
 * The word-lookup layout: meanings first, then only the extras the model was
 * willing to commit to.
 */
function dictionaryRows(
  entry: DictionaryEntry,
  t: Strings,
  targetLang: string,
  sourceLang: string
): HTMLElement {
  const labels = t.dictionary;
  const list = el('dl', { class: 'dictionary' });

  // The direction sits on an inline span, so right-to-left words are ordered
  // correctly and still start next to their label.
  const row = (icon: GlyphName, label: string, value: string, lang?: string, style = '') => {
    if (!value) return;
    const text = setPrivateText(el('span', { class: style, ...(lang === undefined ? {} : { lang }) }), value);
    list.append(
      el('div', { class: 'dictionary-row' }, el('dt', {}, glyph(icon), `${label}:`), el('dd', {}, text))
    );
  };

  row('book', labels.meaning, entry.meanings.join(', '), targetLang, 'strong');
  row('sound', labels.pronunciation, entry.pronunciation ?? '', '', 'mono');
  row(
    'tag',
    labels.partOfSpeech,
    (entry.partsOfSpeech ?? [])
      .map(({ pos, forms }) => {
        const name = labels.pos[pos] ?? labels.pos.other;
        return forms ? `${name}: ${forms}` : name;
      })
      .join('; ')
  );
  row('synonym', labels.synonyms, (entry.synonyms ?? []).join(', '), sourceLang);
  row('antonym', labels.antonyms, (entry.antonyms ?? []).join(', '), sourceLang);
  return list;
}
