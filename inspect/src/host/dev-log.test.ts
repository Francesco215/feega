import { describe, expect, it } from 'vitest';
import { LogLevel } from '../messages';
import { LogStream, MAX_LOG_LINES, logBuffer } from './dev-log';

describe('logBuffer', () => {
  it('splits a chunk into lines and drops blanks', () => {
    const buffer = logBuffer();

    const added = buffer.add(LogStream.Out, 'ready in 300 ms\n\n  Local: http://localhost:5173/\n');

    expect(added.map((l) => l.text)).toEqual(['ready in 300 ms', '  Local: http://localhost:5173/']);
  });

  it('strips terminal colours', () => {
    const [line] = logBuffer().add(LogStream.Out, '\u001b[32mready\u001b[39m');

    expect(line.text).toBe('ready');
  });

  it('marks an error and its stack frames as errors', () => {
    const lines = logBuffer().add(LogStream.Err, 'TypeError: boom\n    at load (src/routes/+page.server.ts:4:9)\n');

    expect(lines.map((l) => l.level)).toEqual([LogLevel.Error, LogLevel.Error]);
  });

  it('marks other stderr as a warning and stdout as info', () => {
    const buffer = logBuffer();

    expect(buffer.add(LogStream.Err, 'deprecated flag')[0].level).toBe(LogLevel.Warn);
    expect(buffer.add(LogStream.Out, 'compiled')[0].level).toBe(LogLevel.Info);
  });

  it('numbers lines in arrival order across chunks', () => {
    const buffer = logBuffer();

    buffer.add(LogStream.Out, 'a');
    const [second] = buffer.add(LogStream.Out, 'b');

    expect(second.id).toBe(1);
  });

  it('keeps only the newest lines', () => {
    const buffer = logBuffer();

    buffer.add(LogStream.Out, Array.from({ length: MAX_LOG_LINES + 5 }, (_, i) => `line ${i}`).join('\n'));

    expect(buffer.all()).toHaveLength(MAX_LOG_LINES);
    expect(buffer.all().at(-1)?.text).toBe(`line ${MAX_LOG_LINES + 4}`);
    expect(buffer.all()[0].text).toBe('line 5');
  });

  it('clears the lines but keeps numbering', () => {
    const buffer = logBuffer();
    buffer.add(LogStream.Out, 'a');

    buffer.clear();

    expect(buffer.all()).toEqual([]);
    expect(buffer.add(LogStream.Out, 'b')[0].id).toBe(1);
  });
});
