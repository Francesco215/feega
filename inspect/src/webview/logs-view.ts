import { LogLevel, LogsMode, type LogLine, type ToView, type ViewMessage } from '../messages';

export const MAX_VIEW_LINES = 1000;

const TAIL_SLACK_PX = 8;

type LogsHeard = Pick<Extract<ViewMessage, { kind: ToView.Logs }>, 'mode' | 'lines'>;

export function appliedLogs(lines: LogLine[], heard: LogsHeard): LogLine[] {
  return heard.mode === LogsMode.Replace ? heard.lines : [...lines, ...heard.lines].slice(-MAX_VIEW_LINES);
}

export function unseenAfter(unseen: number, heard: LogsHeard, open: boolean): number {
  if (heard.mode === LogsMode.Replace) {
    return 0;
  }
  if (open) {
    return 0;
  }

  return unseen + heard.lines.filter((l) => l.level === LogLevel.Error).length;
}

export const atTail = (view: { scrollTop: number; clientHeight: number; scrollHeight: number }) => view.scrollHeight - view.scrollTop - view.clientHeight <= TAIL_SLACK_PX;
