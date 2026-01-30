# Polyglot Web Translator

Multi-provider AI translation browser extension for Chrome/Edge and Firefox. Translate selected text using Google Gemini, OpenAI, Anthropic Claude, or OpenRouter.

## Features

- 🌍 Translate selected text on any webpage
- 🤖 Multiple AI providers: Google Gemini, OpenAI, Claude, OpenRouter
- 🎯 Multiple trigger methods: context menu, floating button, keyboard shortcut
- 🎨 Display modes: inline popup + side panel
- 📜 Translation history
- 🔍 Auto language detection
- 🌐 Cross-browser: Chrome/Edge (Manifest V3) + Firefox

## Tech Stack

- **Framework**: React + TypeScript
- **Build**: Vite
- **Styling**: Tailwind CSS
- **Extension**: Manifest V3 (Chrome) + WebExtensions (Firefox)
- **State**: Zustand

## Project Structure

```
PolyglotWebTranslator/
├── src/
│   ├── background/          # Background service worker
│   │   ├── service-worker.ts
│   │   └── api/             # API integrations
│   │       ├── gemini.ts
│   │       ├── openai.ts
│   │       ├── claude.ts
│   │       ├── openrouter.ts
│   │       └── validate.ts
│   ├── content/             # Content scripts
│   │   ├── content-script.ts
│   │   ├── TranslationPopup.tsx
│   │   └── popup-renderer.tsx
│   ├── popup/               # Extension popup
│   │   ├── index.html
│   │   ├── main.tsx
│   │   └── Popup.tsx
│   ├── options/             # Settings page
│   │   ├── index.html
│   │   ├── main.tsx
│   │   └── Options.tsx
│   ├── shared/              # Shared utilities
│   │   ├── types.ts
│   │   ├── constants.ts
│   │   ├── browser-api.ts
│   │   └── utils.ts
│   └── styles/              # Global styles
│       └── globals.css
├── public/
│   ├── manifest.json        # Extension manifest
│   └── icons/               # Extension icons
├── vite.config.ts
├── vite.config.content.ts
├── vite.config.background.ts
├── tailwind.config.js
└── package.json
```

## Getting Started

### Prerequisites

- Node.js 18+ and npm/pnpm/yarn
- Chrome/Edge or Firefox browser

### Installation

1. Clone the repository or extract the project files

2. Install dependencies:

```bash
npm install
```

3. Create placeholder icon files (required for extension to load):

```bash
mkdir -p public/icons
# Add placeholder 16x16, 48x48, and 128x128 PNG files to public/icons/
# Or use the icons provided in the design phase
```

### Development

Start the development build (watches for changes):

```bash
npm run dev
```

This will create a `dist/` folder with the compiled extension.

### Load Extension in Browser

#### Chrome/Edge

1. Open `chrome://extensions/` (or `edge://extensions/`)
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the `dist/` folder

#### Firefox

1. Open `about:debugging#/runtime/this-firefox`
2. Click "Load Temporary Add-on"
3. Navigate to `dist/` and select `manifest.json`

### Production Build

Build for production:

```bash
npm run build
```

Build for Firefox (if separate config needed):

```bash
npm run build:firefox
```

## Configuration

### API Keys

1. Click the extension icon to open the popup
2. Click "Settings" or "Open Settings"
3. Go to the "API Providers" tab
4. Enter your API keys for each provider:
   - **Google Gemini**: Get from [Google AI Studio](https://makersuite.google.com/app/apikey)
   - **OpenAI**: Get from [OpenAI Platform](https://platform.openai.com/api-keys)
   - **Anthropic Claude**: Get from [Anthropic Console](https://console.anthropic.com/)
   - **OpenRouter**: Get from [OpenRouter Keys](https://openrouter.ai/keys)

### Preferences

Configure translation preferences in Settings:
- Default AI provider
- Default target language
- Theme (light/dark/auto)
- Display mode (popup/sidepanel/both)
- Enable/disable features

## Usage

### Translate Selected Text

1. **Context Menu**: Select text → Right-click → "Translate with Polyglot"
2. **Keyboard Shortcut**: Select text → Press `Ctrl+Shift+T` (or `Cmd+Shift+T` on Mac)
3. **Floating Button** (Phase 3): Select text → Click the translate button that appears

### View Translation History

Open the side panel from the extension icon to view your translation history.

## Development Status

### ✅ Phase 1: MVP (Complete)
- [x] Project setup (Vite, TypeScript, React)
- [x] Manifest V3 configuration
- [x] Popup UI
- [x] Options page UI
- [x] Background service worker
- [x] Content script
- [x] OpenAI provider integration

### ✅ Phase 2: Multi-Provider (Complete)
- [x] Claude integration
- [x] Gemini integration
- [x] OpenRouter integration
- [x] Provider management system
- [x] Provider switching UI
- [x] Modern translation popup (React + Shadow DOM)
- [x] 79 AI models across all providers

### 🔄 Phase 3: Enhanced UX (In Progress)
- [ ] Side panel implementation
- [ ] Translation history UI
- [ ] Floating button trigger
- [x] Inline popup with React + Shadow DOM
- [x] Keyboard shortcuts (Ctrl+Shift+T)
- [x] Context menu translation
- [x] Copy to clipboard
- [x] Dark mode support

### 📋 Phase 4: Polish & Launch (Planned)
- [ ] Cross-browser testing
- [ ] Performance optimization
- [ ] Security audit
- [ ] Chrome Web Store submission
- [ ] Firefox Add-ons submission

## Security

- API keys are stored securely in `chrome.storage.local` (encrypted by browser)
- API keys are never exposed to content scripts
- No telemetry or tracking
- All API calls go directly to configured providers

## Contributing

This is an open-source project. Contributions are welcome!

## License

MIT License - see LICENSE file for details

## Support

For issues, questions, or feature requests, please open an issue on GitHub.

---

**Note**: Polyglot Web Translator has completed Phase 1-2 development. All 4 AI providers (Gemini, OpenAI, Claude, OpenRouter) are fully integrated with 79 models available. Phase 3 enhanced UX features are in progress.
