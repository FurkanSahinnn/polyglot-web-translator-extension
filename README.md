# Polyglot Web Translator

<p align="center">
  <img src=".github/assets/logo-dark.png" alt="Polyglot Web Translator" width="128" height="128">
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

A browser extension that translates the text you select, using an AI service you already have.
It is made for Chrome and Edge 116 or newer and Firefox 142 or newer.

[Türkçe](README.tr.md) · [Privacy](PRIVACY.md) · [Contributing](CONTRIBUTING.md) · [Roadmap](PHASES.md)

## Two ways to translate

| | A tool on this computer | An API key |
|---|---|---|
| Works with | Claude Code, Codex, OpenCode | Google Gemini, OpenAI, Anthropic, OpenRouter |
| You need | The tool, signed in, and Node.js 18 or newer | A key from the provider |
| It costs | Usage from the account you use in the tool | Credit with the provider; Gemini and OpenRouter have a free tier |

You can set up both and switch between them at any time.

## Install the extension

It is not in the browser stores yet, so you build it yourself. You need Git and Node.js 20 or newer.

```sh
git clone https://github.com/FurkanSahinnn/polyglot-web-translator-extension.git
cd polyglot-web-translator-extension
npm ci
npm run build:all
```

- **Chrome, Edge:** open `chrome://extensions` or `edge://extensions`, turn on Developer mode, choose
  **Load unpacked** and select the `dist` folder.
- **Firefox:** open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and
  select `dist-firefox/manifest.json`. Firefox removes it when it closes.

The settings open by themselves and guide you through one of the two setups below.

### Set up a tool on this computer

1. Install one of the tools and sign in to it in a terminal:

   | Tool | Install | Sign in |
   |---|---|---|
   | Claude Code | `npm install -g @anthropic-ai/claude-code` | `claude auth login` |
   | Codex | `npm install -g @openai/codex` | `codex login` |
   | OpenCode | `npm install -g opencode-ai` | `opencode auth login` |

2. In Polyglot's settings, choose **Use a tool on this computer** and allow the connection.
3. Polyglot shows a command that installs the *bridge*, a small program that connects the browser to
   your tools. **The bridge is not on npm yet**, so for now replace `npx polyglot-bridge@latest` in
   that command and run it in the folder you cloned:

   ```sh
   node bridge/bin/polyglot-bridge.js install --extension-id <the ID from the command>
   ```

   In Firefox the option is `--firefox-id`.
4. The settings notice the bridge and list your tools. Pick one; Polyglot translates a test sentence
   with it.

### Set up an API key

Choose **Use an API key**, pick a provider and paste the key. Polyglot checks it, picks a fast model and
translates a test sentence. You can choose the model yourself in the settings.

## Use it

- **On a page:** select text and click the button that appears, right-click and choose **Translate with
  Polyglot**, or press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>Y</kbd>. The translation appears in a card
  on the page, in the side panel, or both.
- **Your own text:** type or paste it into the popup or the side panel.
- **Single words:** you get a dictionary card with meanings, pronunciation and synonyms.
- **History:** the side panel keeps the last 100 translations. You can search and export them, or turn
  the history off. Private windows are never saved.

There are 22 languages to translate into. Polyglot itself speaks English and Turkish. A text can have up
to 10,000 characters.

## How it works

```
page ── selected text ──▶ extension ─┬─ HTTPS ──▶ the provider you have a key for
                                     └─ native messaging ──▶ bridge ──▶ Claude Code / Codex / OpenCode
```

The browser starts the bridge when it is needed. Text from a web page cannot be trusted, so the bridge
runs the tools with file access and commands switched off, and stops if one of them tries anyway. The
details and known limits are in [bridge/README.md](bridge/README.md).

## Privacy and security

- Polyglot has no server, no account and no tracking.
- The text you translate goes to the provider or tool you chose, and that company's terms apply.
- **API keys are stored unencrypted** in your browser profile. Anyone who can read your files can read
  them, so avoid shared computers and set a spending limit with the provider.
- Web pages can neither read your keys nor start a translation.
- With a local tool, Polyglot never sees your password and stores no key. You sign in yourself, in the
  tool.

More in [PRIVACY.md](PRIVACY.md).

**Local tools use your own account and count toward your plan's limits.** Polyglot is not affiliated with
Anthropic, OpenAI or OpenCode. Whether your subscription allows this use is for you to check in its
terms.

## If something does not work

| Problem | Try this |
|---|---|
| The settings keep waiting for the bridge | Run the install command again. The extension's ID changes when you load it from another folder |
| Anything else about the bridge or a tool | `node bridge/bin/polyglot-bridge.js doctor` says what is wrong and how to fix it |
| “Not signed in”, although you are | Sign in from a normal terminal, then press **Check again** |
| Linux: the bridge is installed but not found | Browsers from Snap or Flatpak may not be able to reach it. Use a `.deb` or `.rpm` package |
| Nothing happens on a page | Reload pages that were open before you installed or updated Polyglot. Browsers do not let extensions run on their own pages and stores |
| The shortcut does nothing | Another extension may use it. Change it under **Preferences** in the settings |

The bridge has [more troubleshooting](bridge/README.md#troubleshooting). To remove it, run
`node bridge/bin/polyglot-bridge.js uninstall`.

Found a bug? [Open an issue](https://github.com/FurkanSahinnn/polyglot-web-translator-extension/issues).

## Development

```sh
npm run build        # dist/
npm run check        # types, lint and unit tests
npm run test:e2e     # a real browser and bridge; run `npx playwright install chromium` once before
```

[CONTRIBUTING.md](CONTRIBUTING.md) explains the structure and how to release.

## License

[MIT](LICENSE)

<p align="center">
  Made with ❤️ by <a href="https://github.com/FurkanSahinnn">Furkan Şahin</a>
</p>
