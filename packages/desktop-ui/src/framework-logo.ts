import { LOGO_PATHS, type Logo } from './logos';

const FRAMEWORK_LOGO: Record<string, Logo> = {
  next: 'Next',
  nuxt: 'Nuxt',
  sveltekit: 'Svelte',
  svelte: 'Svelte',
  astro: 'Astro',
  react: 'React',
  'react router': 'ReactRouter',
  vue: 'Vue',
  vite: 'Vite'
};

export const frameworkIconPath = (framework: string): string | null => {
  const logo = FRAMEWORK_LOGO[framework];

  return logo ? LOGO_PATHS[logo] : null;
};
