import { Browser } from './args';

export enum NoProject {
  Home = 'home',
  Terminal = 'terminal'
}

export const NO_PROJECT_TIP = 'Tip: cd your-app && npx feega';

export const homeLine = (url: string) => `No project here. Opened Feega → ${url}`;

export type NoProjectContext = { browser: Browser; ci: boolean };

export const noProjectRoute = ({ browser, ci }: NoProjectContext): NoProject => (browser === Browser.Open && !ci ? NoProject.Home : NoProject.Terminal);
