/** The agent every translation runs as: our prompt, and no tools. */
export const AGENT = 'polyglot';

/**
 * Names of MCP servers the user configured. Our agent may not use them, but
 * OpenCode would still start them, so each is switched off by name.
 *
 * @param {any} servers
 */
export function mcpNames(servers) {
  return servers && typeof servers === 'object'
    ? // `{` could begin an expression OpenCode expands.
      Object.keys(servers).filter((name) => !name.includes('{'))
    : [];
}

/** Sessions we could not delete, say because the browser was killed, go after this long. */
export const LEFTOVER_MS = 60 * 60_000;
