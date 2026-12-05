import type { HomeHost } from '../../../packages/home-ui/src/host';

export type HomeBridge = {
  openDir: HomeHost['open'];
  pickFolder: HomeHost['pickFolder'];
  pickParent: HomeHost['pickParent'];
  createProject: HomeHost['create'];
  openInBrowser: HomeHost['openInBrowser'];
  cloneProject: HomeHost['clone'];
};

export const desktopHost = (bridge: HomeBridge): HomeHost => ({
  open: (dir) => bridge.openDir(dir),
  pickFolder: () => bridge.pickFolder(),
  pickParent: () => bridge.pickParent(),
  create: (ask) => bridge.createProject(ask),
  openInBrowser: (id) => bridge.openInBrowser(id),
  clone: (id) => bridge.cloneProject(id)
});
