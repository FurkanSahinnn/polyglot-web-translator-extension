import { args, mode, onJsonLine, print, record, startGrandchild, translated } from './fake.js';

if (args[0] === '--version') console.log('codex-cli 0.180.0');
else if (args[0] === 'app-server') serve();
else process.exitCode = 2;

function serve() {
  record({ args, home: process.env.CODEX_HOME, started: process.pid });
  let threads = 0;
  onJsonLine((message) => {
    if (message.method) record({ method: message.method, params: message.params });
    else record({ answer: message });
    const { id, method, params } = message;
    const reply = (/** @type {object} */ result) => print({ id, result });
    switch (method) {
      case 'initialize':
        if (mode === 'slow-start') return setTimeout(() => reply({}), 3000);
        return reply({ userAgent: 'codex/0.180.0' });
      case 'account/read':
        return reply(mode === 'signed-out' ? { account: null, requiresOpenaiAuth: true } : { account: { type: 'chatgpt', planType: 'plus' }, requiresOpenaiAuth: true });
      case 'model/list':
        return reply({
          data: [
            { id: 'gpt-a', model: 'gpt-a', displayName: 'GPT A', isDefault: true, supportedReasoningEfforts: [{ reasoningEffort: 'low' }] },
            { id: 'gpt-b', model: 'gpt-b', displayName: 'GPT B', supportedReasoningEfforts: [{ reasoningEffort: 'high' }] },
            { id: 'secret', model: 'secret', hidden: true }
          ]
        });
      case 'thread/start':
        return reply({
          thread: { id: `thread-${++threads}` },
          model: params.model ?? 'gpt-a',
          // An older Codex does not know the field and leaves it out.
          ...(mode === 'old' ? {} : { isolatedDynamicTools: params.isolatedDynamicTools })
        });
      case 'turn/start':
        // Its parser drops a line with half an emoji. The other text is for a server that stops reacting.
        if (/\p{Surrogate}/u.test(params.input[0].text)) return;
        if (params.input[0].text.endsWith('stuck')) return reply({ turn: { id: 'stuck' } });
        reply({ turn: { id: `turn-${params.threadId}` } });
        return turn(params.threadId, params.input[0].text);
      case 'turn/interrupt':
        if (params.turnId === 'stuck') return;
        return reply({});
      case 'thread/unsubscribe':
        return reply({});
    }
  });
}

function turn(/** @type {string} */ threadId, /** @type {string} */ user) {
  const notify = (/** @type {string} */ method, /** @type {object} */ params) => print({ method, params: { threadId, ...params } });
  const failed = (/** @type {string} */ message, /** @type {unknown} */ codexErrorInfo) => {
    const error = { message, codexErrorInfo };
    notify('error', { error, willRetry: false });
    notify('turn/completed', { turn: { status: 'failed', error } });
  };
  if (mode === 'silent') return;
  if (mode === 'grandchild') return startGrandchild();
  if (mode === 'limit') return failed('You have hit your usage limit.', 'usageLimitExceeded');
  if (mode === 'no-model') return failed('model: gpt', 'modelNotFound');
  if (mode === 'crash') process.exit(3);
  const waiting = { message: 'Reconnecting... waiting for network', codexErrorInfo: { responseStreamDisconnected: { httpStatusCode: null } } };
  if (mode === 'offline') {
    for (let i = 0; i < 3; i++) notify('error', { error: waiting, willRetry: true });
    return;
  }
  if (mode === 'tool-call') {
    print({ id: 900, method: 'item/commandExecution/requestApproval', params: { threadId } });
    return;
  }
  if (mode === 'raw-call') return notify('rawResponseItem/completed', { item: { type: 'function_call', name: 'shell' } });
  if (mode === 'tools') return notify('item/started', { item: { type: 'commandExecution', id: 'c' } });

  notify('error', { error: { message: 'Reconnecting... 1/5' }, willRetry: true });
  notify('item/started', { item: { type: 'agentMessage', id: 'think', phase: 'commentary' } });
  notify('item/agentMessage/delta', { itemId: 'think', delta: 'thinking aloud' });
  notify('item/started', { item: { type: 'agentMessage', id: 'answer' } });
  for (const delta of translated(user)) notify('item/agentMessage/delta', { itemId: 'answer', delta });
  if (mode === 'slow') return;
  if (mode === 'interrupted') return notify('error', { error: waiting, willRetry: true });
  notify('item/completed', { item: { type: 'agentMessage', id: 'answer', text: 'would repeat the answer' } });
  notify('turn/completed', { turn: { status: 'completed' } });
}
