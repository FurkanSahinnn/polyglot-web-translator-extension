# Contributing

Bug reports and pull requests are welcome. For a larger change, please open an issue first.

## Get started

You need Node.js 20 or newer.

```sh
npm ci
npm run build:all    # dist/ for Chrome and Edge, dist-firefox/ for Firefox
```

Load the folder as described in the [README](README.md#install-the-extension). After a change, build again,
press reload on the extension's card and reload open tabs: pages keep the content script they started with.

| Command | |
|---|---|
| `npm run build:debug` | A build that keeps the `[Polyglot]` console messages |
| `npm run check` | Types, lint, and the unit tests of the extension and the bridge |
| `npm run test:e2e` | Build, then test in a real browser. Needs `npx playwright install chromium` once; `HEADED=1` shows it |
| `npm run smoke:bridge` | Install, start and remove the bridge in a temporary home folder. On Windows only in CI, because it writes to the registry |
| `npm run lint:firefox` | Mozilla's checks on `dist-firefox/` |
| `npm run check:release` | What must be true before a release |

`npm run dev` rebuilds only the popup, settings and side panel.

## Structure

| Folder | |
|---|---|
| `src/background/` | The worker: provider APIs, the connection to the bridge, history, browser menus |
| `src/content/` | The button and the card on web pages. Plain DOM, no React |
| `src/popup/`, `src/options/`, `src/sidepanel/` | The extension's own pages, in React |
| `src/shared/` | Types, storage, translations of the interface, shared components |
| `bridge/` | The native messaging host, an npm package of its own without dependencies or a build step |

A build runs Vite three times. Content scripts and the worker have to be single files without imports, so
each has its own configuration; the third pass builds the pages. `scripts/verify-build.js` then checks
the result, and `scripts/prepare-firefox.js` copies it and swaps the manifest.

## Rules worth knowing

**Storage.** Only `src/shared/store.ts` reads or writes it. Several parts of the extension write at the same
time, so each update holds a lock and changes only the fields it is given. Never read, change and write back
a whole object yourself.

**Content scripts are not trusted.** They share a process with the web page. They have no access to storage,
receive only the public part of the settings, and may send text to translate but not choose a provider,
model or key. Messages that check keys or reach the bridge are answered only for the extension's own pages;
see `src/background/sender.ts`.

**Messages.** All types are listed in `src/shared/types.ts`. Translations do not use messages: they stream
over a port, through `src/shared/translate-client.ts`.

**Model output is text.** Never put it into the page as HTML. On web pages it goes through
`src/content/private-text.ts`, which keeps it out of the page's reach.

**The bridge accepts a tool, a model and text, nothing else.** No path, argument or environment variable may
come from the extension. [bridge/PROTOCOL.md](bridge/PROTOCOL.md) describes the messages. If you change them
in an incompatible way, raise the version in `bridge/src/constants.js` and `src/shared/constants.ts` together.

**Interface texts** are in `src/shared/i18n/`, in English and Turkish. Every text needs both.

## Tests

- `tests/unit/`: the extension, with Vitest.
- `bridge/test/`: the bridge, with Node's own test runner. `bridge/test-support/` has stand-ins for the three
  tools that can fail in every way we know of.
- `tests/e2e/`: the built extension in Chromium, with the real installer and bridge and the stand-ins, each
  test in a home folder of its own. No accounts are needed and nothing reaches the internet.

The end-to-end tests load a copy of the build that has the native messaging permission from the start,
because the browser's permission prompt cannot be clicked by a test. Firefox is not tested automatically;
please try changes there by hand.

## Release

The order matters. The extension tells people to run `npx polyglot-bridge@latest`. As long as that name is
free on npm, **anyone could publish a program under it, and users would run it.** So the bridge comes first.

1. Before the first release only: choose your Firefox add-on ID in `public/manifest.firefox.json`. It cannot
   be changed after the first upload.
2. Set the same version in `package.json`, `public/manifest.json`, `public/manifest.firefox.json` and
   `bridge/package.json`, then run `npm install` to update the lock file.
3. Run `npm run check`, `npm run test:e2e` and `npm run check:release`.
4. Publish the bridge, and check that it arrived:

   ```sh
   cd bridge
   npm publish
   npx polyglot-bridge@latest --version
   ```

5. Run `npm run build:all` and `npm run lint:firefox`.
6. Zip the *contents* of `dist/` for the Chrome Web Store and Edge Add-ons, and of `dist-firefox/` for
   addons.mozilla.org. Mozilla also asks for the source code, because the build is minified.
7. Once the extension is in the stores, replace the build instructions in both READMEs.

**Extension IDs.** The bridge only answers extensions whose ID it was installed with. Chrome Web Store, Edge
Add-ons and every unpacked copy have different ones. Settings puts the right ID into the install command, so
nothing has to be changed in the code, but someone who moves from an unpacked copy to the store version has
to run the command again.
