/**
 * Hand-written on purpose: the card lives in a shadow root, where the
 * extension's Tailwind build cannot reach it.
 */

const DARK_TOKENS = `
    --surface: #0f172a;
    --sunken: #1e293b;
    --border: #334155;
    --text: #f1f5f9;
    --muted: #cbd5e1;
    --faint: #a3b1c6;
    --brand: #a5b4fc;
    --brand-soft: rgba(129, 140, 248, 0.16);
    --danger: #fca5a5;
    --danger-soft: rgba(127, 29, 29, 0.28);
    --danger-border: rgba(248, 113, 113, 0.35);
    --success: #34d399;
    --warning: #fbbf24;
    --shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.5), 0 24px 48px -12px rgba(0, 0, 0, 0.6);
    color-scheme: dark;
`;

export const CARD_STYLES = `
  .card {
    --surface: #ffffff;
    --sunken: #f8fafc;
    --border: #e2e8f0;
    --text: #0f172a;
    --muted: #475569;
    --faint: #5b6b82;
    --brand: #4f46e5;
    --brand-soft: #eef2ff;
    --danger: #b91c1c;
    --danger-soft: #fef2f2;
    --danger-border: #fecaca;
    --success: #047857;
    --warning: #92400e;
    --shadow: 0 10px 15px -3px rgba(15, 23, 42, 0.12), 0 24px 48px -12px rgba(15, 23, 42, 0.28);
    color-scheme: light;

    position: fixed;
    display: flex;
    flex-direction: column;
    width: 400px;
    max-width: calc(100vw - 24px);
    max-height: calc(100vh - 24px);
    max-height: calc(100dvh - 24px);
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: 14px;
    background: var(--surface);
    box-shadow: var(--shadow);
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
                 "Helvetica Neue", Arial, "Noto Sans", sans-serif;
    font-size: 14px;
    line-height: 1.5;
    text-align: start;
    animation: card-in 0.16s cubic-bezier(0.16, 1, 0.3, 1);
  }
  .card[data-theme="dark"] {${DARK_TOKENS}}
  @media (prefers-color-scheme: dark) { .card[data-theme="auto"] {${DARK_TOKENS}} }

  /* Focus only lands here from script, to put keyboard users next to the buttons. */
  .card:focus { outline: none; }

  @keyframes card-in {
    from { opacity: 0; transform: translateY(-6px) scale(0.985); }
    to   { opacity: 1; transform: none; }
  }

  /* See private-text.ts. */
  .card { -webkit-user-select: none; user-select: none; }
  .card[data-selecting] .output { -webkit-user-select: text; user-select: text; }
  [data-text]::before { content: attr(data-text); }

  p, dl, dt, dd { margin: 0; }
  button { font: inherit; }
  [hidden] { display: none !important; }

  .announcer {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  /* header */

  .header {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 10px 10px 10px 14px;
    background: linear-gradient(135deg, #4f46e5 0%, #9333ea 100%);
    color: #ffffff;
    cursor: grab;
    user-select: none;
    touch-action: none;
  }
  .header:active { cursor: grabbing; }
  .title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.01em;
  }
  .title .icon { width: 17px; height: 17px; }
  .header-actions { display: flex; align-items: center; gap: 6px; min-width: 0; }
  .chip {
    padding: 2px 9px;
    border-radius: 999px;
    background: rgba(15, 23, 42, 0.22);
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
  }
  .icon { display: block; width: 15px; height: 15px; flex: 0 0 auto; }
  .close {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    padding: 0;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: #ffffff;
    cursor: pointer;
    transition: background-color 0.15s ease;
  }
  .close:hover { background: rgba(255, 255, 255, 0.2); }
  .close:focus-visible { outline: 2px solid #ffffff; outline-offset: 1px; }

  /* body */

  .body {
    display: flex;
    flex: 0 1 auto;
    flex-direction: column;
    gap: 12px;
    min-height: 0;
    max-height: 420px;
    padding: 14px;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: var(--border) transparent;
  }
  .body > * { flex: 0 0 auto; }
  .body:focus-visible { outline: 2px solid var(--brand); outline-offset: -2px; }

  .eyebrow {
    display: block;
    margin-bottom: 4px;
    color: var(--faint);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
  .source {
    padding: 10px 12px;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--sunken);
  }
  .source-text {
    color: var(--muted);
    font-size: 13px;
    line-height: 1.55;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .link {
    margin-top: 6px;
    padding: 0;
    border: none;
    border-radius: 4px;
    background: none;
    color: var(--brand);
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
  }
  .link:hover { text-decoration: underline; }
  .link:focus-visible, .button:focus-visible { outline: 2px solid var(--brand); outline-offset: 2px; }

  .result-text {
    font-size: 15px;
    line-height: 1.62;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .truncated {
    margin-top: 10px;
    padding-top: 8px;
    border-top: 1px dashed var(--border);
    color: var(--warning);
    font-size: 12.5px;
  }

  /* dictionary */

  .dictionary { display: grid; gap: 7px; }
  .dictionary-row { display: flex; align-items: baseline; gap: 8px; font-size: 13.5px; line-height: 1.55; }
  .dictionary-row dt { display: inline-flex; flex: 0 0 auto; align-items: baseline; gap: 6px; font-weight: 600; }
  .dictionary-row .icon { width: 13px; height: 13px; transform: translateY(2px); color: var(--faint); }
  .dictionary-row dd { min-width: 0; color: var(--muted); overflow-wrap: anywhere; }
  .dictionary-row .strong { color: var(--text); font-weight: 500; }
  .dictionary-row .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12.5px; }

  /* loading */

  .skeleton { display: grid; gap: 9px; padding: 4px 0 2px; }
  .skeleton span {
    height: 11px;
    border-radius: 999px;
    background: linear-gradient(90deg, var(--sunken) 0%, var(--border) 50%, var(--sunken) 100%) 0 0 / 200% 100%;
    animation: shimmer 1.3s ease-in-out infinite;
  }
  .skeleton span:nth-child(2) { width: 84%; }
  .skeleton span:nth-child(3) { width: 56%; }
  @keyframes shimmer {
    from { background-position: 200% 0; }
    to   { background-position: -200% 0; }
  }

  /* error */

  .error {
    display: flex;
    gap: 10px;
    padding: 12px;
    border: 1px solid var(--danger-border);
    border-radius: 10px;
    background: var(--danger-soft);
  }
  .error > .icon { width: 18px; height: 18px; margin-top: 1px; color: var(--danger); }
  .error-body { min-width: 0; }
  .error-title { color: var(--danger); font-size: 14px; font-weight: 600; }
  .error-hint { margin-top: 3px; color: var(--muted); font-size: 13px; overflow-wrap: anywhere; }
  .error-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 10px; }
  .error-actions .link { margin: 0; }
  .error-detail {
    margin-top: 10px;
    max-height: 130px;
    padding: 8px 10px;
    overflow: auto;
    border-radius: 7px;
    background: var(--surface);
    color: var(--muted);
    font: 12px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  /* footer */

  .footer {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-height: 47px;
    padding: 8px 12px 8px 14px;
    border-top: 1px solid var(--border);
    background: var(--sunken);
  }
  .meta {
    min-width: 0;
    overflow: hidden;
    color: var(--muted);
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .busy::before {
    content: "";
    display: inline-block;
    width: 7px;
    height: 7px;
    margin-inline-end: 8px;
    border-radius: 50%;
    background: var(--brand);
    animation: pulse 1.2s ease-in-out infinite;
  }
  .elapsed { font-variant-numeric: tabular-nums; }
  .elapsed:not(:empty)::before { content: " · "; }
  @keyframes pulse { 50% { opacity: 0.3; } }

  .button {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    gap: 6px;
    height: 30px;
    padding: 0 11px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--surface);
    color: var(--text);
    font-size: 12.5px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }
  .button:hover { border-color: var(--brand); background: var(--brand-soft); }
  .button.primary { border-color: transparent; background: #4f46e5; color: #ffffff; }
  .button.primary:hover { background: #4338ca; }
  .button .icon { width: 13px; height: 13px; }
  .button[data-state="copied"] { border-color: var(--success); color: var(--success); }
  .button[data-state="failed"] { border-color: var(--danger); color: var(--danger); }

  @media (prefers-reduced-motion: reduce) {
    .card, .skeleton span, .busy::before { animation: none; }
    .button, .close { transition: none; }
  }
`;
