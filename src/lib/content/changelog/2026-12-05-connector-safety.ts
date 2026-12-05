import type { ChangelogEntry } from './index';

const entry: ChangelogEntry = {
  date: '2026-12-05',
  title: 'Safer Claude connector',
  items: ['The Claude connector refuses edits from viewers and to files that run code', 'Claude edits a live session only when GitHub confirms you can push to its repo']
};

export default entry;
