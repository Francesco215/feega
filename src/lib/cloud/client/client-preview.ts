type Pkg = { scripts?: { build?: string }; dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
type Files = Record<string, string>;
type Asset = string | Uint8Array;

export type BuildPlan = { error: string; command?: undefined; outDir?: undefined } | { error?: undefined; command: string[]; outDir: string };
type OutDir = string | { error: string };
type Framework = { name: string; is: (pkg: Pkg) => boolean; outDir: (pkg: Pkg, files: Files) => OutDir };

const BUILD = ['npm', 'run', 'build'];
const NEXT_CONFIG = /^next\.config\.(js|mjs|cjs|ts)$/;
const STATIC_EXPORT = /output\s*:\s*['"]export['"]/;
const MAP_COMMENT = /\n?\/[/*]# sourceMappingURL=[^\n]*$/;
const DROPPED = [/\.map$/, /(^|\/)\.env(\.|$)/];

const has = (pkg: Pkg, name: string) => Boolean(pkg.dependencies?.[name] ?? pkg.devDependencies?.[name]);

const nextExports = (files: Files) => Object.entries(files).some(([path, text]) => NEXT_CONFIG.test(path) && STATIC_EXPORT.test(text));

const FRAMEWORKS: Framework[] = [
  { name: 'Next', is: (pkg) => has(pkg, 'next'), outDir: (pkg, files) => (nextExports(files) ? 'out' : { error: "Next apps need output: 'export' in next.config for a client preview" }) },
  { name: 'SvelteKit', is: (pkg) => has(pkg, '@sveltejs/kit'), outDir: (pkg) => (has(pkg, '@sveltejs/adapter-static') ? 'build' : { error: 'SvelteKit apps need @sveltejs/adapter-static for a client preview' }) },
  { name: 'Vite', is: (pkg) => has(pkg, 'vite'), outDir: () => 'dist' }
];

const UNSUPPORTED = { error: `client previews support Vite, SvelteKit (adapter-static) and Next (output: 'export') apps` };

export function buildPlanOf(pkg: Pkg, files: Files): BuildPlan {
  if (!pkg.scripts?.build) {
    return { error: 'package.json has no build script' };
  }

  const framework = FRAMEWORKS.find((f) => f.is(pkg));
  if (!framework) {
    return UNSUPPORTED;
  }

  const outDir = framework.outDir(pkg, files);
  return typeof outDir === 'string' ? { command: BUILD, outDir } : outDir;
}

const kept = (path: string) => !DROPPED.some((rule) => rule.test(path));

const stripped = (path: string, text: Asset): Asset => (/\.(js|mjs|css)$/.test(path) && typeof text === 'string' ? text.replace(MAP_COMMENT, '\n') : text);

export const uploadOf = (files: Record<string, Asset>): Record<string, Asset> => Object.fromEntries(Object.entries(files).filter(([path]) => kept(path)).map(([path, text]) => [path, stripped(path, text)]));
