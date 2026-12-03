export enum LinkKind {
  Live = 'live',
  Cloud = 'cloud'
}

export const LINK_KIND_NAME: Record<LinkKind, string> = {
  [LinkKind.Live]: 'Live link',
  [LinkKind.Cloud]: 'Cloud link'
};

export const LINK_KIND_EXPLAINER: Record<LinkKind, string> = {
  [LinkKind.Live]: 'Your app runs on your computer. Others see and edit it live while your editor is open. Works with every app Feega supports.',
  [LinkKind.Cloud]: 'The app runs in the browser in Feega Cloud, no computer needed. Beta, some apps only.'
};
