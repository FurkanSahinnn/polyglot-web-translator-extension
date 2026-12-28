/**
 * Server-Sent Events, the framing all four providers stream with.
 *
 * Network chunks end anywhere: inside a line, between the CR and LF of one line
 * break, or inside the blank line that closes an event. The parser keeps whatever
 * is incomplete until the rest arrives.
 */
export class SseParser {
  private buffer = '';
  private data: string[] = [];

  /** Feed decoded text; returns the `data` of every event it completed. */
  push(chunk: string): string[] {
    this.buffer += chunk;
    const events: string[] = [];

    for (;;) {
      const lineBreak = /\r\n|\n|\r/.exec(this.buffer);
      if (!lineBreak) break;
      // A CR at the very end may be half of a CRLF.
      if (lineBreak[0] === '\r' && lineBreak.index === this.buffer.length - 1) break;

      const line = this.buffer.slice(0, lineBreak.index);
      this.buffer = this.buffer.slice(lineBreak.index + lineBreak[0].length);
      this.takeLine(line, events);
    }
    return events;
  }

  /** The stream ended. A last event without its closing blank line still counts. */
  end(): string[] {
    const events: string[] = [];
    if (this.buffer) this.takeLine(this.buffer.replace(/\r$/, ''), events);
    this.takeLine('', events);
    this.buffer = '';
    return events;
  }

  private takeLine(line: string, events: string[]): void {
    if (line === '') {
      if (this.data.length > 0) events.push(this.data.join('\n'));
      this.data = [];
      return;
    }
    // Comments (":" first) are keep-alives. `event:` repeats what the JSON says.
    if (line.startsWith('data:')) this.data.push(line.slice(5).replace(/^ /, ''));
  }
}
