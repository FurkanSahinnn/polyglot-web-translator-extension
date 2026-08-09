# Polyglot Web Translator

<p align="center">
  <img src="public/icons/polyglot_web_translator_logo_dark_theme.png" alt="Polyglot Web Translator Logo" width="128" height="128">
</p>

<p align="center">
  <strong>Multi-provider AI translation browser extension for Chrome/Edge and Firefox.</strong><br>
  Translate selected text using Google Gemini, OpenAI, Anthropic Claude, or OpenRouter.
</p>

<p align="center">
  <a href="https://github.com/FurkanSahinnn/polyglot-web-translator-extension">
    <img src="https://img.shields.io/github/stars/FurkanSahinnn/polyglot-web-translator-extension?style=social" alt="GitHub Stars">
  </a>
  <a href="https://github.com/FurkanSahinnn/polyglot-web-translator-extension/blob/main/LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License">
  </a>
  <a href="https://buymeacoffee.com/furkansahinnn">
    <img src="https://img.shields.io/badge/Buy%20Me%20a%20Coffee-ffdd00?style=flat&logo=buy-me-a-coffee&logoColor=black" alt="Buy Me A Coffee">
  </a>
</p>

---

## Features

- 🌍 Translate selected text on any webpage
- 🤖 Multiple AI providers: Google Gemini, OpenAI, Claude, OpenRouter
- 🎯 Multiple trigger methods: context menu, floating button, keyboard shortcut
- 📖 Single words get a dictionary card: meanings, IPA, part of speech, synonyms, antonyms
- ✍️ Type or paste text straight into the toolbar popup or the side panel
- 🎨 Display modes: on-page card, side panel, or both
- 📜 Searchable translation history with JSON export
- 🔍 Auto language detection
- 🌐 Cross-browser: Chrome/Edge (Manifest V3) + Firefox

## Tech Stack

- **Framework**: React + TypeScript
- **Build**: Vite
- **Styling**: Tailwind CSS
- **Extension**: Manifest V3 (Chrome) + WebExtensions (Firefox)

## Project Structure

<!-- AUTO-GENERATED: from src/ tree -->

```
PolyglotWebTranslator/
├── src/
│   ├── background/              # Background service worker
│   │   ├── service-worker.ts
│   │   └── api/                 # API integrations
│   │       ├── gemini.ts
│   │       ├── openai.ts
│   │       ├── claude.ts
│   │       ├── openrouter.ts
│   │       └── validate.ts      # API key validation
│   ├── content/                 # Content scripts
│   │   ├── content-script.ts
│   │   ├── floating-button-renderer.ts   # Selection trigger (plain DOM)
│   │   ├── TranslationPopup.tsx          # On-page result card
│   │   └── popup-renderer.tsx            # Shadow-DOM host + card styles
│   ├── popup/                   # Extension popup
│   │   ├── index.html
│   │   ├── main.tsx
│   │   └── Popup.tsx
│   ├── options/                 # Settings page
│   │   ├── index.html
│   │   ├── main.tsx
│   │   └── Options.tsx
│   ├── sidepanel/               # Side panel (Chrome only)
│   │   ├── index.html
│   │   ├── main.tsx
│   │   └── SidePanel.tsx
│   ├── shared/                  # Shared code
│   │   ├── types.ts
│   │   ├── constants.ts
│   │   ├── browser-api.ts       # chrome/browser API shim
│   │   ├── ui.tsx               # Buttons, fields, cards, modal
│   │   ├── icons.tsx
│   │   ├── logger.ts            # Dev-only logging
│   │   ├── utils.ts
│   │   ├── useTheme.ts
│   │   ├── useLanguage.ts
│   │   └── i18n/                # en.ts, tr.ts
│   └── styles/                  # Global styles
│       └── globals.css
├── public/
│   ├── manifest.json            # Chrome/Edge manifest (MV3)
│   ├── manifest.firefox.json    # Firefox manifest
│   └── icons/                   # Extension icons
├── scripts/
│   └── prepare-firefox.js       # Firefox build packaging
├── docs/
│   ├── CONTRIBUTING.md          # Development guide
│   └── RUNBOOK.md               # Release & support procedures
├── vite.config.ts
├── vite.config.content.ts
├── vite.config.background.ts
├── tailwind.config.js
└── package.json
```

<!-- /AUTO-GENERATED -->

## Getting Started

### Prerequisites

- Node.js 18+ (Vite 6 requires `^18 || ^20 || >=22`; Node 20 LTS recommended) and npm 9+
- Chrome/Edge 114+ (for side panel support) or Firefox 109+

### Installation

1. Clone the repository:

```bash
git clone https://github.com/FurkanSahinnn/polyglot-web-translator-extension.git
cd polyglot-web-translator-extension
```

2. Install dependencies:

```bash
npm ci
```

3. Build the extension:

```bash
npm run build
```

Icons are included in `public/icons/` — no extra setup needed.

### Scripts

<!-- AUTO-GENERATED: from package.json "scripts" -->

| Command | Description |
|---------|-------------|
| `npm run dev` | Watch-mode build of the extension pages only (popup, options, side panel) |
| `npm run build` | Full production build into `dist/` (type-check + 3 Vite passes) |
| `npm run build:chrome` | Alias for `npm run build` |
| `npm run build:firefox` | Full build, then packages `dist-firefox/` with the Firefox manifest |
| `npm run build:all` | Builds both `dist/` and `dist-firefox/` |
| `npm run build:debug` | Same as `build`, but keeps the `[Polyglot]` console logs for troubleshooting |
| `npm run clean` | Deletes `dist/` (runs automatically before every build) |
| `npm run preview` | Vite static preview server (not used for extension development) |
| `npm run type-check` | `tsc --noEmit` |
| `npm run lint` | ESLint over `src/` with `--max-warnings 0` |

<!-- /AUTO-GENERATED -->

> ⚠️ `npm run dev` only rebuilds the extension pages. Changes to `src/content/` or
> `src/background/` require a full `npm run build`. See
> [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md#build-pipeline) for why.

### Load Extension in Browser

#### Chrome

1. Run `npm run build`
2. Open `chrome://extensions/`
3. Enable "Developer mode" (toggle in the top right)
4. Click "Load unpacked" and select the `dist/` folder

#### Edge

1. Run `npm run build`
2. Open `edge://extensions/`
3. Enable "Developer mode" (toggle at the bottom of the **left sidebar**, not the top right)
4. Click "Load unpacked" and select the `dist/` folder

After changing code, rebuild and press the ↻ button on the extension card. Reload any
already-open tabs too — the content script is only injected at page load.

#### Firefox

1. Run `npm run build:firefox`
2. Open `about:debugging#/runtime/this-firefox`
3. Click "Load Temporary Add-on"
4. Navigate to `dist-firefox/` and select `manifest.json`

Firefox must load `dist-firefox/`, not `dist/` — the Chrome build uses
`background.service_worker` and `side_panel`, which Firefox does not accept.

### Production Build

Build both browser targets at once:

```bash
npm run build:all
```

Release and store-submission steps are documented in [docs/RUNBOOK.md](docs/RUNBOOK.md).

## Configuration

### First run

With no API key saved, Settings opens a four-step setup instead of the full page: pick a
provider, pick the language you want text translated into, paste your key. The key is checked,
a model is picked and proven with a real translation, and the provider is made your default —
the last screen shows the test translation in the language you chose, so the first thing you
see is proof rather than a promise.

### API Keys

1. Click the extension icon to open the popup
2. Click "Settings" or "Open Settings"
3. Go to the "API Providers" tab
4. Enter your API keys for each provider:
   - **Google Gemini**: Get from [Google AI Studio](https://makersuite.google.com/app/apikey)
   - **OpenAI**: Get from [OpenAI Platform](https://platform.openai.com/api-keys)
   - **Anthropic Claude**: Get from [Anthropic Console](https://console.anthropic.com/)
   - **OpenRouter**: Get from [OpenRouter Keys](https://openrouter.ai/keys)

There is no Save button and no Test button. A key is checked against the provider as soon as
you paste it, and everything is written to storage as you change it.

### Model selection

Each provider is either **Automatic** or **I choose**:

- **Automatic** (default) picks a model for you, proves it by running a real translation, and
  keeps the provider on something that answers. If the chosen model is retired, drops off your
  plan, or has no quota left, the extension walks down a shortlist of alternatives and tells you
  which one it moved to. A failed translation invalidates the stored verdict, and any verdict
  older than a week is re-checked, so a retirement gets noticed rather than cached forever.
- **I choose** pins one exact model and never substitutes. Picking a model from the dropdown
  switches the provider to this mode on its own, because naming a model is itself a decision.

The automatic pick prefers the small fast tier of each provider — cheaper and quicker, with no
meaningful quality loss on a sentence of prose — and prefers the newest generation within that
tier, so a new stable release is picked up without a code change. Preview and experimental
builds are skipped while any stable model exists.

### Preferences

Configure translation preferences in Settings:
- Default AI provider
- Default target language
- Theme (light/dark/auto)
- Display mode (popup/sidepanel/both)
- Enable/disable features

## Usage

### Translate Selected Text

1. **Floating Button**: Select text → click the button that appears near your selection
2. **Context Menu**: Select text → Right-click → "Translate with Polyglot"
3. **Keyboard Shortcut**: Select text → Press `Ctrl+Shift+T` (or `Cmd+Shift+T` on Mac)

The floating button and context menu can each be turned off in Settings.

### Look Up a Single Word

Selecting one word (or a short term such as "machine learning") switches the result to a
dictionary card — meanings, IPA pronunciation, part of speech with inflected forms, and
synonyms/antonyms in the source language. Anything longer is translated as prose.

Detection is two-layered: a script-aware check decides whether the selection *could* be a
headword — Chinese and Japanese write without spaces, Thai separates phrases rather than
words, and "New York" is two tokens but one term — and the model then confirms or rejects
it. Fields the model is not confident about are left out rather than invented.

### Translate Text Directly

Click the extension icon and type or paste into the **Quick translate** box, or open the
side panel and use its **Translate** tab. Both honour the provider and target language you
pick, and every result is saved to history.

### View Translation History

Open the side panel — **History** button in the popup on Chrome/Edge, or the sidebar on
Firefox — to browse, search, and export your translations. Up to 100 entries are kept
locally, and the panel updates live while you translate on a page.

## What's Included

This extension comes fully loaded with:

| Category | Features |
|----------|----------|
| **AI Providers** | Google Gemini, OpenAI, Anthropic Claude, OpenRouter (100+ models) |
| **Translation Triggers** | Floating button on selection, Context menu, Keyboard shortcut (Ctrl+Shift+T), Manual entry in popup & side panel |
| **Display Options** | On-page card, Dictionary card for single words, Side panel (Chrome/Edge) or sidebar (Firefox), History with search & export |
| **Customization** | Dark/Light/Auto theme, Multi-language UI (EN/TR) |
| **Browser Support** | Chrome, Edge, Firefox |
| **Privacy** | Local storage only, No data collection, Direct API calls |

> 📋 For detailed development roadmap and planned features, see [PHASES.md](PHASES.md)

## Security

- API keys are stored securely in `chrome.storage.local` (encrypted by browser)
- API keys are never exposed to content scripts
- No telemetry or tracking
- All API calls go directly to configured providers

## Contributing

This is an open-source project. Contributions are welcome!

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

📖 Read [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) first — it covers the build pipeline,
the message contract, storage keys, the manual QA checklist (there is no automated test
suite yet), and the PR checklist.

## License

MIT License - see [LICENSE](LICENSE) file for details.

## Support

For issues, questions, or feature requests, please [open an issue](https://github.com/FurkanSahinnn/polyglot-web-translator-extension/issues) on GitHub.

### ☕ Buy Me a Coffee

If you find this project useful and want to support its development:

<a href="https://buymeacoffee.com/furkansahinnn" target="_blank">
  <img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="50">
</a>

## Links

- 🐙 **GitHub**: [FurkanSahinnn/polyglot-web-translator-extension](https://github.com/FurkanSahinnn/polyglot-web-translator-extension)
- ☕ **Buy Me a Coffee**: [buymeacoffee.com/furkansahinnn](https://buymeacoffee.com/furkansahinnn)
- 📜 **Privacy Policy**: [PRIVACY.md](https://github.com/FurkanSahinnn/polyglot-web-translator-extension/blob/main/PRIVACY.md)
- 🛠️ **Contributing Guide**: [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md)
- 🚀 **Release Runbook**: [docs/RUNBOOK.md](docs/RUNBOOK.md)
- 📋 **Development Roadmap**: [PHASES.md](PHASES.md)

---

<p align="center">
  Made with ❤️ by <a href="https://github.com/FurkanSahinnn">Furkan Şahin</a>
</p>
