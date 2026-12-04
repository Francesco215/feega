import type { LogLine, ToView, ViewMessage } from '../messages';
import { appliedLogs, unseenAfter } from './logs-view';
import { openMotion } from './motion-state.svelte';

export const logs = $state<{ open: boolean; lines: LogLine[]; unseen: number }>({ open: false, lines: [], unseen: 0 });

export type LogsDriver = { clear: () => void };

let driver: LogsDriver = { clear: () => undefined };

export const wireLogs = (next: LogsDriver) => (driver = next);

export const clearLogs = () => driver.clear();

export function logsHeard(heard: Extract<ViewMessage, { kind: ToView.Logs }>) {
  logs.unseen = unseenAfter(logs.unseen, heard, logs.open);
  logs.lines = appliedLogs(logs.lines, heard);
}

export function openLogs(open: boolean) {
  logs.open = open;
  if (open) {
    logs.unseen = 0;
    openMotion(false);
  }
}
