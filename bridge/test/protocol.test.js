import assert from 'node:assert/strict';
import { randomBytes, randomInt } from 'node:crypto';
import { test } from 'node:test';
import { LIMITS } from '../src/constants.js';
import { classifyFailure, cleanDetail } from '../src/errors.js';
import { FrameReader, FramingError, encodeFrame, splitText } from '../src/framing.js';
import { parseRequest, requestId } from '../src/validate.js';

test('frames survive any split into chunks', () => {
  const messages = [{ a: 1 }, 'çeviri 👋', null, { long: 'x'.repeat(70_000) }, []];
  const bytes = Buffer.concat(messages.map(encodeFrame));
  for (let round = 0; round < 50; round++) {
    const reader = new FrameReader();
    const seen = [];
    for (let at = 0; at < bytes.length; ) {
      const size = randomInt(1, round < 5 ? 5000 : 40_000);
      seen.push(...reader.push(bytes.subarray(at, at + size)));
      at += size;
    }
    assert.deepEqual(seen, messages);
  }
});

test('a frame that is not JSON does not hide the next one', () => {
  const bad = encodeFrame('xxx');
  bad.write('{nope', 4);
  assert.deepEqual(new FrameReader().push(Buffer.concat([bad, encodeFrame({ ok: true })])), [undefined, { ok: true }]);
});

test('random bytes either fail or give messages, but never hang or grow', () => {
  for (let round = 0; round < 300; round++) {
    const reader = new FrameReader(1024);
    try {
      for (let i = 0; i < 20; i++) assert.ok(Array.isArray(reader.push(randomBytes(randomInt(0, 200)))));
    } catch (error) {
      assert.ok(error instanceof FramingError);
    }
  }
});

test('a length over the limit is refused before its body arrives', () => {
  assert.throws(() => new FrameReader().push(Buffer.from([255, 255, 255, 255])), FramingError);
});

test('deltas fit the browser and keep emoji whole', () => {
  const text = 'ab👋'.repeat(30_000);
  const pieces = splitText(text);
  assert.equal(pieces.join(''), text);
  assert.ok(pieces.every((piece) => encodeFrame({ type: 'delta', id: 'x', text: piece }).length < 1024 * 1024));
  assert.ok(pieces.every((piece) => piece.isWellFormed?.() ?? true));
  assert.ok(encodeFrame({ text: '\u0001'.repeat(LIMITS.deltaChars) }).length < 256 * 1024);
});

const translate = { type: 'translate', id: '1', engine: 'claude-cli', system: 's', user: 'u' };

test('accepts the requests in PROTOCOL.md', () => {
  for (const message of [
    { type: 'hello', id: '1', protocol: 1, extensionVersion: '2.0.0' },
    { type: 'status', id: 'a_b-1', engine: 'codex-cli', refresh: true },
    { type: 'models', id: '1', engine: 'opencode-cli' },
    translate,
    { ...translate, model: 'openrouter/anthropic/claude-opus-5.5:free' },
    { ...translate, model: 'opus[1m]' },
    { type: 'cancel', id: '1' }
  ]) {
    assert.equal(parseRequest(message), message);
  }
});

test('refuses everything else', () => {
  for (const message of [
    undefined, null, 1, 'x', [], {},
    { type: 'translate' },
    { ...translate, id: '' },
    { ...translate, id: 'a b' },
    { ...translate, id: 'x'.repeat(65) },
    { ...translate, id: 7 },
    { ...translate, engine: 'bash' },
    { ...translate, engine: 'constructor' },
    { ...translate, engine: '__proto__' },
    { ...translate, type: 'toString' },
    { ...translate, args: ['--dangerously-skip-permissions'] },
    { ...translate, cwd: '/' },
    { ...translate, path: '/bin/sh' },
    { ...translate, model: '--help' },
    { ...translate, model: 'a b' },
    { ...translate, model: 'a\nb' },
    { ...translate, model: 'x'.repeat(201) },
    { ...translate, model: null },
    { ...translate, user: '' },
    { ...translate, user: 5 },
    { ...translate, user: 'x'.repeat(LIMITS.userChars + 1) },
    { ...translate, system: 'x'.repeat(LIMITS.systemChars + 1) },
    { ...translate, system: 'a\0b' },
    { type: 'hello', id: '1', protocol: '1', extensionVersion: 'x' },
    { type: 'status', id: '1', engine: 'claude-cli', refresh: 'yes' }
  ]) {
    assert.throws(() => parseRequest(message), { code: 'bad-request' }, JSON.stringify(message)?.slice(0, 80));
  }
  assert.equal(requestId({ id: 'ok' }), 'ok');
  assert.equal(requestId({ id: { toString: () => 'x' } }), '');
});

test('failures get the right code', () => {
  /** @type {[string, number | undefined, string][]} */
  const cases = [
    ['Not logged in · Please run /login', undefined, 'cli-signed-out'],
    ['OAuth token has expired', undefined, 'cli-signed-out'],
    ['anything', 401, 'cli-signed-out'],
    ["You've hit your session limit · resets 3pm", undefined, 'rate-limited'],
    ['Free usage limit reached', undefined, 'rate-limited'],
    ['Credit balance is too low', undefined, 'rate-limited'],
    ['Input token limit exceeded', undefined, 'cli-error'],
    ['prompt is too long: 250000 tokens > 200000 maximum', undefined, 'cli-error'],
    ['This would exceed your rate limit of 30,000 input tokens per minute', undefined, 'rate-limited'],
    ['Model not found: a/b.', undefined, 'model-unavailable'],
    ['fetch failed: getaddrinfo ENOTFOUND api.example.com', undefined, 'network'],
    ['Internal server error', 500, 'cli-error'],
    ['', undefined, 'cli-error']
  ];
  for (const [text, status, code] of cases) assert.equal(classifyFailure(text, status).code, code, text);
});

test('details are short, plain and without credentials', () => {
  assert.equal(cleanDetail('\u001b[31mError:\u001b[0m\n  bad\tkey sk-ant-api03-AbCd '), 'Error: bad key [hidden]');
  for (const secret of ['AIzaSyA1234567890abcdefghijk', 'gho_16C7e42F292c6912E7710c838347Ae178B4a', 'eyJhbGciOiJ9IUzI1.eyJzdWIi0.abc']) {
    assert.equal(cleanDetail(`key=${secret}`), 'key=[hidden]');
  }
  assert.equal(cleanDetail('unknown option --dangerously-skip-permissions'), 'unknown option --dangerously-skip-permissions');
  assert.equal(cleanDetail('x'.repeat(1000)).length, 300);
});
