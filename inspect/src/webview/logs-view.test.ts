import { describe, expect, it } from 'vitest';
import { LogLevel, LogsMode, type LogLine } from '../messages';
import { MAX_VIEW_LINES, appliedLogs, atTail, unseenAfter } from './logs-view';

const line = (id: number, level = LogLevel.Info): LogLine => ({ id, level, text: `line ${id}` });

describe('appliedLogs', () => {
  it('replaces the lines on a replay', () => {
    expect(appliedLogs([line(0)], { mode: LogsMode.Replace, lines: [line(5)] })).toEqual([line(5)]);
  });

  it('appends new lines after the ones already there', () => {
    expect(appliedLogs([line(0)], { mode: LogsMode.Append, lines: [line(1)] }).map((l) => l.id)).toEqual([0, 1]);
  });

  it('keeps only the newest lines', () => {
    const many = Array.from({ length: MAX_VIEW_LINES }, (_, i) => line(i));

    const next = appliedLogs(many, { mode: LogsMode.Append, lines: [line(MAX_VIEW_LINES)] });

    expect(next).toHaveLength(MAX_VIEW_LINES);
    expect(next[0].id).toBe(1);
  });
});

describe('unseenAfter', () => {
  const error = [line(1, LogLevel.Error), line(2, LogLevel.Warn)];

  it('counts the errors that arrive while the panel is closed', () => {
    expect(unseenAfter(1, { mode: LogsMode.Append, lines: error }, false)).toBe(2);
  });

  it('does not count while the panel is open', () => {
    expect(unseenAfter(0, { mode: LogsMode.Append, lines: error }, true)).toBe(0);
  });

  it('does not count a replay of old output', () => {
    expect(unseenAfter(0, { mode: LogsMode.Replace, lines: error }, false)).toBe(0);
  });

  it('a cleared log has nothing unseen', () => {
    expect(unseenAfter(3, { mode: LogsMode.Replace, lines: [] }, false)).toBe(0);
  });
});

describe('atTail', () => {
  it('follows while the view sits at the bottom', () => {
    expect(atTail({ scrollTop: 600, clientHeight: 200, scrollHeight: 800 })).toBe(true);
  });

  it('forgives a few pixels of rounding', () => {
    expect(atTail({ scrollTop: 595, clientHeight: 200, scrollHeight: 800 })).toBe(true);
  });

  it('pauses once the reader scrolls up', () => {
    expect(atTail({ scrollTop: 300, clientHeight: 200, scrollHeight: 800 })).toBe(false);
  });
});
