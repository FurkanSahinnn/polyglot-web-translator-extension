# polyglot-bridge

Lets the Polyglot browser extension translate with the **Claude Code**, **Codex** or **OpenCode**
you already have on your computer. No API key goes into the browser: the tools use their own sign-in
and your existing plan.

A browser extension cannot start programs by itself. This small program does it on its behalf,
through the browser's [native messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging).
It has no dependencies and needs Node.js 18 or newer.

## Install

1. Install at least one tool and sign in:

   | Tool | Install | Sign in |
   |---|---|---|
   | Claude Code | `npm install -g @anthropic-ai/claude-code` | `claude auth login` |
   | Codex | `npm install -g @openai/codex` | `codex login` |
   | OpenCode | `npm install -g opencode-ai` | `opencode auth login` |

2. Copy the command from the extension's settings and run it in a terminal. It looks like this:

   ```sh
   npx polyglot-bridge@latest install --extension-id abcdefghijklmnopabcdefghijklmnop
   ```

   For Firefox it has `--firefox-id` instead. Both options can be repeated, and IDs from earlier
   installs are kept.

3. Press “Check again” in the extension.

Everything is installed for your user account only; no administrator rights are needed. To update, run
the same command again and press “Check again”. The previous version's files stay until the next
update, because the browser may still be running them.

### From a clone, before the package is on npm

```sh
git clone https://github.com/furkansahinnn/polyglot-web-translator-extension.git
cd polyglot-web-translator-extension
node bridge/bin/polyglot-bridge.js install --extension-id <id>
```

The ID of an unpacked extension is on `chrome://extensions` with developer mode on. The bridge is
copied, so the clone may be moved or deleted afterwards; run `install` again after changing the code.

## Commands

| Command | |
|---|---|
| `polyglot-bridge install` | Install, update, or allow another extension ID |
| `polyglot-bridge doctor` | Check the bridge, the browsers and each tool, and say how to fix what is wrong. Exits with 1 if translation would not work |
| `polyglot-bridge config` | Show the settings |
| `polyglot-bridge config set <key> <value>` | Change one |
| `polyglot-bridge config unset <key>` | Back to automatic |
| `polyglot-bridge uninstall` | Remove everything the installer created |

Without a global install, write `npx polyglot-bridge` in front.

Settings: `claude.path`, `codex.path` and `opencode.path` for a tool in an unusual place,
`claude.home` and `codex.home` for `CLAUDE_CONFIG_DIR` and `CODEX_HOME`, and `proxy`. They can only be
changed here, never by the extension.

## What gets installed

| | Linux | macOS | Windows |
|---|---|---|---|
| Program, settings, log | `~/.polyglot-bridge` | `~/.polyglot-bridge` | `%LOCALAPPDATA%\PolyglotBridge` |
| Registration | `NativeMessagingHosts` in each browser's folder in `~/.config`, and `~/.mozilla/native-messaging-hosts` | the same in `~/Library/Application Support` | `HKCU\Software\<browser>\NativeMessagingHosts` |

The registration is one entry called `com.polyglot.bridge`. An entry with that name that belongs to
another program is never overwritten or removed. Brave reads Chrome's folder on Linux and macOS.

## How it works

The browser starts the bridge when the extension connects and talks to it over stdin and stdout, as
described in [PROTOCOL.md](PROTOCOL.md). There is no network port for web pages to find.

- **Claude Code**: one `claude -p` per translation.
- **Codex**: a `codex app-server` with a temporary thread per translation.
- **OpenCode 1**: a private `opencode serve` on 127.0.0.1 with a random port and password.
- **OpenCode 2**: `opencode acp`, over stdin and stdout.

The Codex and OpenCode servers stay ready for three minutes after the last use. Each tool gets at most
three translations at once; the rest wait. When the browser disconnects, every process is stopped.

## Security

Page text is untrusted, and these tools are normally able to run commands and read files. The bridge
is built so that a page cannot make them do either.

- **The extension only names a tool and a model and sends text.** Anything else in a request is
  rejected. Command lines, paths and environment variables come from the bridge alone, nothing goes
  through a shell, and page text never becomes an argument or part of a configuration.
- **Tools are switched off, and this is verified.** Claude Code has to list zero tools before its
  answer is used. Codex has to confirm an isolated thread. OpenCode runs an agent that denies every
  permission. If the model asks for a tool anyway, the translation is stopped with `cli-unsafe`.
- **`@file` mentions are off.** Claude Code replaces `@some/path` in a prompt with that file's content
  even when it has no tools, so a page could have asked for private files. Two independent switches
  prevent it.
- **Text cannot be a command.** Some tools run a prompt that starts with `/` as a command, and in
  OpenCode 2 your own command files may contain shell lines. The bridge starts every prompt with a
  fixed word, so a page's text is never in that position.
- **Your setup for coding stays out.** MCP servers, hooks and memory files such as `CLAUDE.md` and
  `AGENTS.md` are not used, and nothing is kept in the tools' history. The working folder is empty.
- **Only your extension may connect.** The browser checks the extension ID, and the bridge checks it
  again.
- **The bridge never reads your credentials** and does not send anything anywhere itself. The tools
  talk to their providers as they always do, so the text you translate goes to that provider.
- **The log contains no page text**, only events, error messages and sizes. It is in `logs/bridge.log`
  in the program's folder and stays under half a megabyte.

## Troubleshooting

Start with `npx polyglot-bridge doctor`.

| Problem | |
|---|---|
| The extension does not find the bridge | Run the install command from the extension's settings again. The ID changes when an unpacked extension is loaded from another folder |
| It still does not, on Linux | Browsers installed as a Snap or Flatpak are sealed off from programs outside. Use the browser's `.deb`, `.rpm` or similar package |
| A tool is not found | Run `install` again from a terminal where the tool works, or set its path: `polyglot-bridge config set claude.path /full/path/to/claude` |
| “Not signed in”, although you are | Sign in from a normal terminal, then press “Check again”. If your sign-in is an environment variable in your shell's profile, a browser started from the desktop does not see it |
| Your provider needs a proxy | `polyglot-bridge config set proxy http://host:port` |
| “could not be changed” for a browser | Its `NativeMessagingHosts` is a file or a link that leads nowhere. Remove it and install again; the other browsers are already done |
| “Too old” | Update the tool with the command `doctor` shows. The bridge does not fall back to a less safe way of running it |
| OpenCode fails with a database error | OpenCode 1 and 2 cannot share a data folder. This also happens without the bridge; keep one version |

## Known limits

- The first translation with OpenCode after installing takes several seconds longer.
- OpenCode still loads `instructions` listed in your global `opencode.json`, and version 2 also loads
  plugins listed there. Version 2 loads your global `AGENTS.md` too if you have several configuration
  files or set `OPENCODE_CONFIG` or `OPENCODE_CONFIG_DIR`.
- OpenCode offers free models without a sign-in. Their providers may use what you send; check
  OpenCode's terms before choosing one.
- If the bridge is killed outright, Claude Code finishes the answer it is working on, and an unfinished
  OpenCode session stays in its history until the bridge runs an hour or more later.

## Development

```sh
npm run test:bridge   # from the repository's root
```

The tests use stand-ins for the three tools and temporary folders, so they need no accounts and leave
your browsers alone. The code is plain JavaScript with JSDoc types, without a build step.

## Uninstall

```sh
npx polyglot-bridge uninstall
```

The tools themselves and their sign-ins are not touched. Files the installer did not create are left
in place and listed.
