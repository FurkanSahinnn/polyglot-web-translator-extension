# Bridge protocol, version 1

The browser starts the host and talks to it over stdin/stdout using native messaging: a 4-byte
native-endian length followed by UTF-8 JSON. Types live in `src/shared/bridge-protocol.ts`.

## Rules

- The extension names an engine (`claude-cli`, `codex-cli`, `opencode-cli`) and supplies text. It
  never supplies arguments, paths, environment variables or credentials, and the host rejects any
  field it does not know.
- Every request carries an `id` chosen by the extension. Every request except `cancel` gets exactly
  one terminal reply with that `id`: `hello`, `status`, `models`, `done` or `error`.
- `hello` comes first. A protocol number the host does not support is answered with
  `error: unsupported-protocol`.
- Host to browser messages stay under 1 MB (the browser's limit); `delta.text` is capped at 256 KB.
- A `translate` that yields no text ends with `error: cli-error`, never with an empty `done`.
- The host puts `Request:` and a blank line in front of `user`, so that no tool can take the text for
  one of its commands. `user` should therefore say itself where the text to translate begins and ends.
  Unpaired surrogates in `user` and `system` become U+FFFD.
- When stdin closes, the host stops every process it started and exits.

## Requests and replies

| Request | Replies |
|---|---|
| `hello { protocol, extensionVersion }` | `hello { protocol, version, platform }` |
| `status { engine, refresh? }` | `status { engine, status }` |
| `models { engine }` | `models { models, defaultModel? }` |
| `translate { engine, model?, system, user }` | `delta { text }` …, then `done { model?, truncated }` or `error { code, message }` |
| `cancel { id }` | none of its own; the translate request with that `id` ends with `error: cancelled` |

## Error codes

`bad-request`, `unsupported-protocol`, `cli-missing`, `cli-signed-out`, `cli-outdated`, `cli-unsafe`,
`model-unavailable`, `rate-limited`, `network`, `timeout`, `refused`, `cancelled`, `cli-error`,
`internal`.
