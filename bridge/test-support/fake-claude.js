import { args, forever, mode, onJsonLine, print, readStdin, record, startEscapee, startGrandchild, translated } from './fake.js';

const flags = ['--safe-mode', '--strict-mcp-config', '--tools', '--no-session-persistence', '--effort'];
record({ args, env: { attachments: process.env.CLAUDE_CODE_DISABLE_ATTACHMENTS, home: process.env.CLAUDE_CONFIG_DIR }, cwd: process.cwd() });

if (args[0] === '--version') console.log('2.1.358 (Claude Code)');
else if (args[0] === '--help') console.log(mode === 'old' ? '--model' : flags.join('\n'));
else if (args[0] === 'auth') {
  const loggedIn = mode !== 'signed-out';
  console.log(JSON.stringify(loggedIn ? { loggedIn, authMethod: 'claude.ai', subscriptionType: 'max' } : { loggedIn, authMethod: 'none' }));
  process.exitCode = loggedIn ? 0 : 1;
} else if (args.includes('--input-format')) {
  onJsonLine((message) =>
    print({
      type: 'control_response',
      response: { subtype: 'success', request_id: message.request_id, response: { models: [{ value: 'default' }, { value: 'opus', displayName: 'Opus' }] } }
    })
  );
} else if (mode === 'old') {
  console.error("error: unknown option '--safe-mode'");
  process.exitCode = 1;
} else await translate();

async function translate() {
  const user = await readStdin();
  record({ user });
  const event = (/** @type {object} */ value) => print({ type: 'stream_event', event: value });
  const result = (/** @type {object} */ value) => print({ type: 'result', subtype: 'success', is_error: false, num_turns: 1, ...value });

  if (mode === 'no-init') return event({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'x' } });
  print({ type: 'system', subtype: 'init', tools: mode === 'tools' ? ['Bash'] : [], mcp_servers: [], model: 'claude-haiku-5-5' });
  if (mode === 'silent') return forever();
  if (mode === 'grandchild') {
    startGrandchild();
    process.on('SIGTERM', () => {});
    return forever();
  }
  if (mode === 'signed-out') {
    print({ type: 'assistant', error: 'authentication_failed', message: {} });
    return result({ is_error: true, result: 'Not logged in · Please run /login' });
  }
  if (mode === 'limit') return result({ is_error: true, api_error_status: 429, result: "You've hit your weekly limit" });
  if (mode === 'no-model') return result({ is_error: true, api_error_status: 404, result: 'There is an issue with the selected model' });
  if (mode === 'offline') return result({ is_error: true, result: 'Connection refused (ECONNREFUSED)' });
  if (mode === 'escape') {
    startEscapee();
    process.exit(3);
  }
  if (mode === 'crash') return void (process.exitCode = 3);

  event({ type: 'message_start' });
  if (mode === 'tool-call') return event({ type: 'content_block_start', content_block: { type: 'tool_use', name: 'Bash' } });
  for (const text of translated(user)) event({ type: 'content_block_delta', delta: { type: 'text_delta', text } });
  if (mode === 'slow') return forever();
  if (mode === 'interrupted') return event({ type: 'message_start' });
  event({ type: 'message_delta', delta: { stop_reason: mode === 'cut' ? 'max_tokens' : 'end_turn' } });
  result({ result: user });
}
