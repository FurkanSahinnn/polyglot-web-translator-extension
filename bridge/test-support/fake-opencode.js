import { readFileSync } from 'node:fs';
import http from 'node:http';
import { args, mode, onJsonLine, print, record, startGrandchild, translated } from './fake.js';

const version = process.env.FAKE_VERSION ?? '1.19.6';
const config = JSON.parse(process.env.OPENCODE_CONFIG_CONTENT ?? '{}');

if (args[0] === '--version') console.log(version);
else if (args[0] === 'serve') serve();
else if (args[0] === 'acp') acp();
else process.exitCode = 2;

/** Version 1, and the part of version 2 that reports MCP servers. */
function serve() {
  if (mode === 'old' && args.includes('--pure')) {
    console.log('opencode serve\n\nOptions:\n      --port        port to listen on                [number] [default: 0]');
    process.exitCode = 1;
    return;
  }
  record({ args, config, configDir: process.env.OPENCODE_CONFIG_DIR, started: process.pid });
  const password = process.env.OPENCODE_SERVER_PASSWORD;
  /** @type {http.ServerResponse | undefined} */
  let events;
  let sessions = 0;
  const emit = (/** @type {string} */ type, /** @type {object} */ properties) =>
    events?.write(`data: ${JSON.stringify({ type, properties })}\n\n`);

  const server = http.createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    const reply = (/** @type {unknown} */ value) => response.end(JSON.stringify(value));
    if (request.headers.authorization !== `Basic ${Buffer.from(`opencode:${password}`).toString('base64')}`) {
      response.statusCode = 401;
      return reply({});
    }
    const url = request.url ?? '';
    if (request.method !== 'GET') record({ method: request.method, url, body: body && JSON.parse(body) });

    if (url === '/event') {
      events = response;
      return response.writeHead(200, { 'content-type': 'text/event-stream' }).flushHeaders();
    }
    if (url === '/api/config') return reply([{ type: 'document', info: { mcp: { servers: { gmail: {} } } } }]);
    if (url === '/config') return reply({ mcp: { gmail: { type: 'local', command: ['mail'] }, ...config.mcp }, model: 'acme/one' });
    if (url === '/agent') {
      const deny = { permission: '*', pattern: '*', action: 'deny' };
      const rules = [{ permission: '*', pattern: '*', action: 'allow' }, deny];
      if (mode === 'tools') rules.push({ permission: 'bash', pattern: '*', action: 'allow' });
      return reply([{ name: config.default_agent, permission: rules }]);
    }
    if (url === '/config/providers') {
      return reply({ providers: mode === 'signed-out' ? [] : [{ id: 'acme', name: 'Acme', models: { one: { name: 'One' } } }] });
    }
    if (url.startsWith('/session?')) return reply([]);
    if (url === '/session') return reply({ id: `ses_${++sessions}` });
    const [, , sessionID, action] = url.split('/');
    if (action === 'prompt_async') {
      response.writeHead(204).end();
      return answer(sessionID, JSON.parse(body).parts[0].text);
    }
    reply(true);
  });
  server.listen(0, '127.0.0.1', () => {
    console.log(`opencode server listening on http://127.0.0.1:${/** @type {any} */ (server.address()).port}`);
  });

  function answer(/** @type {string} */ sessionID, /** @type {string} */ user) {
    const failed = (/** @type {object} */ error) => {
      emit('session.error', { sessionID, error });
      emit('session.idle', { sessionID });
    };
    const text = (/** @type {string} */ messageID, /** @type {string} */ id, type = 'text') =>
      emit('message.part.updated', { sessionID, part: { sessionID, messageID, id, type } });
    const delta = (/** @type {string} */ partID, /** @type {string} */ value) =>
      emit('message.part.delta', { sessionID, partID, field: 'text', delta: value });
    if (mode === 'silent') return;
    if (mode === 'grandchild') return startGrandchild();
    if (mode === 'limit') {
      for (const attempt of [1, 2]) emit('session.status', { sessionID, status: { type: 'retry', attempt, message: 'You have hit your usage limit.' } });
      return;
    }
    if (mode === 'no-model') return failed({ name: 'UnknownError', data: { message: 'Model not found: acme/one.\n  at stack' } });
    if (mode === 'offline') return failed({ name: 'APIError', data: { message: 'Unable to connect. ECONNREFUSED' } });
    if (mode === 'crash') process.exit(3);

    text('msg_user', 'part_user');
    emit('message.updated', { sessionID, info: { sessionID, id: 'msg_1', role: 'assistant', providerID: 'acme', modelID: 'one' } });
    if (mode === 'tool-call') return text('msg_1', 'part_tool', 'tool');
    text('msg_1', 'part_think', 'reasoning');
    delta('part_think', 'thinking aloud');
    text('msg_1', 'part_answer');
    for (const piece of translated(user)) delta('part_answer', piece);
    if (mode === 'slow') return;
    if (mode === 'interrupted') return emit('session.status', { sessionID, status: { type: 'retry', attempt: 1, message: 'reset' } });
    emit('session.idle', { sessionID });
  }
}

/** Version 2. */
function acp() {
  const agent = config.agents[config.default_agent];
  // The real one replaces `{file:…}` with the file, once, when it starts.
  const system = readFileSync(agent.system.slice('{file:'.length, -1), 'utf8');
  record({ args, config, system, started: process.pid });
  let sessions = 0;
  let model = 'acme/one';
  const options = () => [
    { id: 'mode', currentValue: mode === 'old' ? 'build' : config.default_agent },
    { id: 'model', currentValue: model, options: mode === 'signed-out' ? [] : [{ value: 'acme/one', name: 'Acme / One' }] }
  ];
  onJsonLine((message) => {
    record({ method: message.method, params: message.params });
    const { id, method, params } = message;
    const reply = (/** @type {object} */ result) => print({ jsonrpc: '2.0', id, result });
    const refuse = (/** @type {object} */ error) => print({ jsonrpc: '2.0', id, error });
    const update = (/** @type {object} */ value) =>
      print({ jsonrpc: '2.0', method: 'session/update', params: { sessionId: params.sessionId, update: value } });

    if (method === 'session/new') return reply({ sessionId: `ses_${++sessions}`, configOptions: options() });
    if (method === 'session/list') return reply({ sessions: [] });
    if (method === 'session/set_config_option') {
      if (mode === 'no-model') return refuse({ code: -32602, message: 'model not found' });
      model = params.value;
      return reply({ configOptions: options() });
    }
    if (method !== 'session/prompt') return id === undefined || reply({});

    const user = params.prompt[0].text;
    // The real one runs a command here.
    if (user.trim().startsWith('/')) return record({ command: user }), reply({ stopReason: 'end_turn' });
    if (mode === 'silent') return;
    if (mode === 'grandchild') return startGrandchild();
    if (mode === 'limit') return refuse({ code: -32003, message: 'You have hit your usage limit.', data: { errorName: 'provider.quota', status: 429 } });
    if (mode === 'offline') return refuse({ code: -32603, message: 'Internal error: Unable to connect ECONNREFUSED' });
    if (mode === 'crash') process.exit(3);
    if (mode === 'tool-call') return print({ jsonrpc: '2.0', id: 900, method: 'session/request_permission', params: { sessionId: params.sessionId } });
    if (mode === 'tools') return update({ sessionUpdate: 'tool_call', title: 'bash' });
    update({ sessionUpdate: 'agent_thought_chunk', content: { type: 'text', text: 'thinking aloud' } });
    for (const text of translated(user)) update({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text } });
    if (mode === 'slow') return;
    if (mode === 'interrupted') return update({ sessionUpdate: 'session_info_update', _meta: { 'opencode/retry': { attempt: 1, error: {} } } });
    reply({ stopReason: mode === 'cut' ? 'max_tokens' : 'end_turn' });
  });
}
