# Development Phases

This document tracks the development phases and roadmap for Polyglot Web Translator.

---

## ✅ Phase 1: MVP (Complete)

Core extension functionality with single provider support.

- [x] Project setup (Vite, TypeScript, React)
- [x] Manifest V3 configuration
- [x] Popup UI
- [x] Options page UI
- [x] Background service worker
- [x] Content script
- [x] OpenAI provider integration

---

## ✅ Phase 2: Multi-Provider (Complete)

Extended AI provider support and improved translation UI.

- [x] Claude integration
- [x] Gemini integration
- [x] OpenRouter integration
- [x] Provider management system
- [x] Provider switching UI
- [x] Modern translation popup (React + Shadow DOM)
- [x] Dynamic model fetching from APIs
- [x] 100+ AI models across all providers

---

## ✅ Phase 3: Enhanced UX (Complete)

User experience improvements and additional features.

- [x] Translation card on the page (Shadow DOM; plain DOM instead of React since 2.0.0)
- [x] Keyboard shortcut (Alt+Shift+Y)
- [x] Context menu translation
- [x] Copy to clipboard
- [x] Dark/Light/Auto theme support
- [x] Internationalization (English/Turkish UI)
- [x] Firefox compatibility
- [x] Privacy policy & terms
- [x] Side panel (Chrome/Edge) and sidebar (Firefox)
- [x] Translation history
- [x] Floating button trigger (`src/content/trigger-button.ts`, toggle in Settings)

---

## 🔄 Phase 4: Polish & Launch (In Progress)

Final polish and store submissions.

- [ ] Cross-browser testing
- [ ] Performance optimization
- [ ] Security audit
- [ ] Chrome Web Store submission
- [ ] Firefox Add-ons submission
- [ ] Edge Add-ons submission

---

## 🔄 Phase 5: Tools on This Computer (In Progress)

Translating with the user's own AI tools instead of an API key.

- [x] Claude Code, Codex and OpenCode as providers
- [x] The bridge that connects the browser to them (`bridge/`)
- [x] Guided setup for a local tool or an API key
- [x] Translations appear while they are written, and can be cancelled
- [x] Automated tests, including end to end in Chromium
- [ ] Bridge published on npm (before the extension, see the Contributing Guide)

---

## 📋 Future Enhancements (Planned)

Ideas for future versions:

- [x] Export translation history — shipped in the side panel (with search)
- [ ] Batch translation (multiple paragraphs)
- [ ] Custom translation prompts
- [ ] Offline translation cache
- [ ] Text-to-speech for translations
- [ ] Translation comparison (multiple providers)
- [ ] Browser sync for settings
- [ ] Custom keyboard shortcuts
- [ ] Translation annotations/notes

---

## Version History

| Version | Phase | Status |
|---------|-------|--------|
| 0.1.0 | Phase 1 | ✅ Complete |
| 0.2.0 | Phase 2 | ✅ Complete |
| 0.3.0 | Phase 3 | ✅ Complete |
| 1.0.0 | Phase 4 | 🔄 In Progress |
| 2.0.0 | Phase 5 | 🔄 In Progress |

---

> **Note**: For contributing to any of these features, please check the [Contributing Guide](CONTRIBUTING.md) and open an issue to discuss before starting work. Release and store-submission steps for Phase 4 are in its [Release section](CONTRIBUTING.md#release).
