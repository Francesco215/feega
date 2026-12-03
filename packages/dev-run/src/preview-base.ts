import { Framework } from './run-plan';

const PORT_SLOT = '{port}';

export enum PreviewBase {
  Launcher = 'launcher',
  KitConfig = 'kit-config',
  None = 'none'
}

export const PREVIEW_BASE: Record<Framework, PreviewBase> = {
  [Framework.Vite]: PreviewBase.Launcher,
  [Framework.SvelteKit]: PreviewBase.KitConfig,
  [Framework.ReactRouter]: PreviewBase.None,
  [Framework.Nuxt]: PreviewBase.None,
  [Framework.Astro]: PreviewBase.None,
  [Framework.Next]: PreviewBase.None,
  [Framework.Gatsby]: PreviewBase.None,
  [Framework.Angular]: PreviewBase.None,
  [Framework.Cra]: PreviewBase.None,
  [Framework.Generic]: PreviewBase.None
};

export function previewBaseOf(framework: Framework, port: number, preview: string | undefined): string | null {
  if (!preview || PREVIEW_BASE[framework] !== PreviewBase.Launcher) {
    return null;
  }

  return new URL(preview.replace(PORT_SLOT, String(port))).pathname;
}
