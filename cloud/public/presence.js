const SOURCE_TEXT = /^(?:.*\/)?([^/]+):(\d+):\d+$/;

export const selectionOf = (at) => (at ? `${at.file}:${at.line}:${at.col}` : null);

export const othersOf = (room) => room.peers.filter((peer) => peer.userId !== room.self);

function lineOf(peer) {
  const match = peer.selection?.match(SOURCE_TEXT);
  return match ? `${peer.name} is editing ${match[1]}:${match[2]}` : `${peer.name} is here`;
}

export const editingOf = (room) => othersOf(room).map(lineOf);
