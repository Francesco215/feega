import { DISCORD_URL, DOCS_URL, GITHUB_URL, SOCIAL_LINKS } from '../links';
import { DISCORD_ICON, GITHUB_ICON, X_ICON } from '../social-icons';

export const QUICK_START_URL = `${DOCS_URL}/getting-started/quick-start/`;

export const THANKS_PAGE = {
  title: 'thanks for downloading feega',
  started: 'your download should start.',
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
  stepsLink: 'read the quick start',
  cardsLabel: 'stay close'
} as const;

export enum CardKind {
  Discord = 'discord',
  Github = 'github',
  X = 'x',
  Docs = 'docs'
}

const X_URL = SOCIAL_LINKS.find((link) => link.label === 'X')?.href ?? '';

export const THANKS_CARDS = [
  { kind: CardKind.Discord, title: 'discord', text: 'ask a question, share what you made.', href: DISCORD_URL, icon: DISCORD_ICON },
  { kind: CardKind.Github, title: 'github', text: 'star the repo. it helps more than you think.', href: GITHUB_URL, icon: GITHUB_ICON },
  { kind: CardKind.X, title: 'x', text: 'follow along as it gets built.', href: X_URL, icon: X_ICON },
  { kind: CardKind.Docs, title: 'docs', text: 'every mode, shortcut and setting.', href: DOCS_URL, icon: '' }
] as const;
