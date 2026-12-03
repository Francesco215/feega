import { ALTERNATIVES, ALTERNATIVES_INDEX, ALTERNATIVES_PATH, alternativePath } from '../alternatives';
import { DOWNLOAD_PATH } from '../links';
import { topicPath, type Hub } from './topic';
import { TEMPLATE_TITLES } from '../templates';
import { REACT } from './for/react';
import { NEXTJS } from './for/nextjs';
import { SVELTEKIT } from './for/sveltekit';
import { VUE } from './for/vue';
import { TAILWIND } from './for/tailwind';
import { VSCODE } from './integrations/vscode';
import { CURSOR } from './integrations/cursor';
import { WINDSURF } from './integrations/windsurf';
import { VSCODIUM } from './integrations/vscodium';

export const FOR_HUB: Hub = {
  path: '/for',
  title: 'Visual editing for React, Vue, Nuxt and more | Feega',
  description: 'How Feega maps a click to your source in each framework, what it writes back (Tailwind, CSS modules or <style>) and where it stops.',
  heading: 'Feega for your framework',
  menuLabel: 'frameworks',
  intro: 'One page per stack, covering how a click on the page finds the line in your code and what Feega writes there or leaves alone.',
  body: [
    'Feega works on the source, so the question for each stack is how a click on the page finds the file that drew it. In development only, Feega tags each element with the file, line and column it came from. These pages explain how that happens in React with Vite, in Next.js, in SvelteKit and in Vue and Nuxt, and where a stack needs its own handling.',
    'The second question is what gets written back. In a Tailwind project it is the matching utility class, and at a smaller preview width it changes the class that applies at that width. Without Tailwind it is a CSS module next to the component in React and Next.js, or a rule in the style block in Svelte and Vue. The Tailwind page covers the class rules on their own.',
    'Every page also says where Feega stops. Class names built by an expression such as cn() or clsx(), and text that comes from data rather than markup, are not written: Feega says why and points at the line.'
  ],
  topics: { react: REACT, nextjs: NEXTJS, sveltekit: SVELTEKIT, vue: VUE, tailwind: TAILWIND }
};

export const INTEGRATIONS_HUB: Hub = {
  path: '/integrations',
  title: 'Feega in VS Code, Cursor, Windsurf and VSCodium | Feega',
  description: 'Install Feega in the editor you already use. Where to get it, the commands and settings, and how it sits next to AI agents in each editor.',
  heading: 'Feega in your editor',
  menuLabel: 'editors',
  intro: 'Feega is one extension built on the VS Code extension API, so it runs in VS Code and in the editors built on it. Each page covers install, first run and the details that differ.',
  body: [
    'The same editor runs in VS Code, Cursor, Windsurf and VSCodium on macOS, Windows and Linux. What changes from one to the next is where you install it: VS Code reads the Visual Studio Marketplace, while Cursor, Windsurf and VSCodium read Open VSX, where Feega is published too.',
    'These pages are about the editor around Feega rather than the framework under it: the install step, the first run, the commands and settings, and how Feega sits next to the AI agent that editor ships with. An agent is good at work that needs reading, such as wiring a form. A prompt is a slow way to move a button eight pixels, and a click in the running app is not.',
    'If you use none of these editors, npx feega in the app folder opens the same editor in your browser, and the desktop app runs it on its own.'
  ],
  topics: { vscode: VSCODE, cursor: CURSOR, windsurf: WINDSURF, vscodium: VSCODIUM }
};

export const HUBS: readonly Hub[] = [FOR_HUB, INTEGRATIONS_HUB];

const FIXED_LABELS: Readonly<Record<string, string>> = {
  '/': 'Feega home',
  [DOWNLOAD_PATH]: 'Download Feega',
  '/pricing': 'Pricing',
  '/changelog': 'Changelog',
  [ALTERNATIVES_PATH]: ALTERNATIVES_INDEX.heading
};

const LABELS: Readonly<Record<string, string>> = {
  ...FIXED_LABELS,
  ...TEMPLATE_TITLES,
  ...Object.fromEntries(HUBS.map((h) => [h.path, h.heading])),
  ...Object.fromEntries(HUBS.flatMap((h) => Object.entries(h.topics).map(([slug, t]) => [topicPath(h, slug), t.heading]))),
  ...Object.fromEntries(Object.entries(ALTERNATIVES).map(([slug, a]) => [alternativePath(slug), a.heading]))
};

export const linkLabel = (path: string): string | undefined => LABELS[path];

export const hubOf = (path: string): Hub | undefined => HUBS.find((h) => h.path === path);
