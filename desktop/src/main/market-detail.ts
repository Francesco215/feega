export enum DetailKind {
  Component = 'component',
  Page = 'page',
  Plugin = 'plugin'
}

export enum DetailSection {
  Preview = 'preview',
  Does = 'does',
  Use = 'use'
}

export const DETAIL_SECTIONS: Readonly<Record<DetailKind, readonly DetailSection[]>> = {
  [DetailKind.Component]: [DetailSection.Use, DetailSection.Preview],
  [DetailKind.Page]: [DetailSection.Use, DetailSection.Preview],
  [DetailKind.Plugin]: [DetailSection.Use, DetailSection.Does]
};

export enum Device {
  Desktop = 'desktop',
  Tablet = 'tablet',
  Mobile = 'mobile'
}

export const DEVICE_WIDTH: Readonly<Record<Device, number>> = {
  [Device.Desktop]: 1280,
  [Device.Tablet]: 768,
  [Device.Mobile]: 375
};

export enum PreviewTheme {
  Light = 'light',
  Dark = 'dark'
}

export const previewSrc = (live: string, theme: PreviewTheme): string => `${live}#${theme}`;

export const findItem = <T extends { id: string }>(items: readonly T[], id: string | null): T | undefined => items.find((item) => item.id === id);

export const marketKey = (shelf: string, collection: string, open: string | null): string => `marketplace-${shelf}-${collection}-${open ?? 'grid'}`;

export enum UseState {
  Focus = 'focus',
  NeedsProject = 'needs-project'
}

export const useStateOf = (openProjects: number): UseState => (openProjects > 0 ? UseState.Focus : UseState.NeedsProject);
