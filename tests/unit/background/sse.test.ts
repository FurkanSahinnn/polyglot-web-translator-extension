// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { SseParser } from '@/background/api/sse';

const parse = (chunks: string[]) => {
  const parser = new SseParser();
  return [...chunks.flatMap((chunk) => parser.push(chunk)), ...parser.end()];
};

describe('SseParser', () => {
  const stream = ': keep-alive\r\n\r\nevent: a\r\ndata: {"x":1}\r\n\r\ndata: one\r\ndata:two\r\n\r\ndata: last';
  const expected = ['{"x":1}', 'one\ntwo', 'last'];

  it('gives the same events wherever the stream is split', () => {
    for (const text of [stream, stream.replaceAll('\r\n', '\n'), stream.replaceAll('\r\n', '\r')]) {
      expect(parse([text])).toEqual(expected);
      expect(parse([...text])).toEqual(expected);
      for (let at = 1; at < text.length; at++) {
        expect(parse([text.slice(0, at), text.slice(at)])).toEqual(expected);
      }
    }
  });

  it('reports an event as soon as its blank line arrives', () => {
    const parser = new SseParser();
    expect(parser.push('data: a\n')).toEqual([]);
    expect(parser.push('\n')).toEqual(['a']);
    expect(parser.end()).toEqual([]);
  });
});
