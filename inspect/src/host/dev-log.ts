import { LogLevel, type LogLine } from '../messages';
import { plain } from './dev-output';

export enum LogStream {
  Out = 'out',
  Err = 'err'
}

export const MAX_LOG_LINES = 1000;

const ERROR_LINE = /error|failed|cannot|exception|^\s+at\s/i;

function levelOf(stream: LogStream, text: string): LogLevel {
  if (stream === LogStream.Err) {
    return ERROR_LINE.test(text) ? LogLevel.Error : LogLevel.Warn;
  }

  return LogLevel.Info;
}

export function logBuffer() {
  let lines: LogLine[] = [];
  let next = 0;

  return {
    add(stream: LogStream, chunk: string): LogLine[] {
      const added = plain(chunk)
        .split('\n')
        .map((text) => text.trimEnd())
        .filter(Boolean)
        .map((text) => ({ id: next++, level: levelOf(stream, text), text }));
      lines = [...lines, ...added].slice(-MAX_LOG_LINES);

      return added;
    },
    all: (): LogLine[] => lines,
    clear: () => {
      lines = [];
    }
  };
}
