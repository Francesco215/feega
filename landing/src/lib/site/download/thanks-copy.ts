import { DISCORD_URL, DOCS_URL, GITHUB_URL, SOCIAL_LINKS } from '../links';

export const QUICK_START_URL = `${DOCS_URL}/getting-started/quick-start/`;

export const THANKS_PAGE = {
  title: 'thanks for downloading feega',
  started: 'your download should start,',
  retry: "click here if it didn't.",
  mirror: 'or get it from the github release page',
  pickTitle: 'pick your system',
  pickLead: 'choose the file for your computer and the download starts.',
  phone: 'send this link to your computer. feega runs on macOS, Windows and Linux.',
  phoneLink: 'feega.app/download',
  stepsLabel: 'next steps',
  steps: [
    { title: 'open the app', text: 'open the dmg and drag feega to applications. on windows run the installer.' },
    { title: 'open your project folder', text: 'pick the folder of your web app. feega starts its dev server.' },
    { title: 'connect your agent', text: 'claude code, cursor, codex and the rest read the same files.' }
  ],
  stepsLink: 'read the quick start'
} as const;

export enum LinkKind {
  Discord = 'discord',
  Github = 'github',
  X = 'x',
  Docs = 'docs'
}

const X_URL = SOCIAL_LINKS.find((link) => link.label === 'X')?.href ?? '';

export const THANKS_LINKS = [
  { kind: LinkKind.Discord, label: 'discord', href: DISCORD_URL },
  { kind: LinkKind.Github, label: 'star on github', href: GITHUB_URL },
  { kind: LinkKind.X, label: 'x', href: X_URL },
  { kind: LinkKind.Docs, label: 'docs', href: DOCS_URL }
] as const;
