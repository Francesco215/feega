import { describe, expect, it } from 'vitest';
import { buildCatalog } from '../../../packages/library/src/catalog';
import { newPage } from './new-page';

const catalog = buildCatalog();

const project = (files: Record<string, string>) => async (path: string) => files[path] ?? null;

const pkg = (deps: string[]) => JSON.stringify({ dependencies: Object.fromEntries(deps.map((d) => [d, '1'])) });

const paths = (out: Awaited<ReturnType<typeof newPage>>) => (out.ok ? out.changes.map((c) => c.path) : []);

describe('newPage route files', () => {
  it.each([
    ['next', { 'package.json': pkg(['next', 'react']), 'app/layout.tsx': '', 'tsconfig.json': '{}' }, 'app/about/page.tsx'],
    ['next src dir', { 'package.json': pkg(['next', 'react']), 'src/app/layout.tsx': '', 'tsconfig.json': '{}' }, 'src/app/about/page.tsx'],
    ['sveltekit', { 'package.json': pkg(['@sveltejs/kit', 'svelte']) }, 'src/routes/about/+page.svelte'],
    ['astro', { 'package.json': pkg(['astro']) }, 'src/pages/about.astro'],
    ['nuxt', { 'package.json': pkg(['nuxt', 'vue']), 'pages/index.vue': '' }, 'pages/about.vue']
  ])('%s writes %s', async (_name, files, expected) => {
    const out = await newPage(project(files), { route: 'about', item: null, catalog, pro: noPro });

    expect(out).toMatchObject({ ok: true, route: '/about' });
    expect(paths(out)).toContain(expected);
  });

  it('turns a typed name into a route', async () => {
    const out = await newPage(project({ 'package.json': pkg(['astro']) }), { route: ' /About Us ', item: null, catalog, pro: noPro });

    expect(out).toMatchObject({ ok: true, route: '/about-us' });
  });

  it('allows a nested route', async () => {
    const out = await newPage(project({ 'package.json': pkg(['astro']) }), { route: 'blog/first', item: null, catalog, pro: noPro });

    expect(paths(out)).toContain('src/pages/blog/first.astro');
  });

  it('writes a heading in a blank page', async () => {
    const out = await newPage(project({ 'package.json': pkg(['@sveltejs/kit', 'svelte']) }), { route: 'about', item: null, catalog, pro: noPro });

    expect(out.ok && out.changes[0].after).toContain('<h1>About</h1>');
    expect(out.ok && out.changes[0].before).toBe('');
  });

  it('fills the page with a library section and its files', async () => {
    const out = await newPage(project({ 'package.json': pkg(['@sveltejs/kit', 'svelte']) }), { route: 'pricing', item: 'pricing', catalog, pro: noPro });

    expect(out.ok).toBe(true);
    expect(paths(out)).toEqual(expect.arrayContaining(['src/routes/pricing/+page.svelte', 'src/lib/components/feega/Pricing.svelte']));
    expect(out.ok && out.changes.find((c) => c.path.endsWith('+page.svelte'))!.after).toContain('<Pricing />');
  });
});

describe('newPage refusals', () => {
  it('refuses frameworks whose router needs a config change', async () => {
    const out = await newPage(project({ 'package.json': pkg(['react', 'vite']) }), { route: 'about', item: null, catalog, pro: noPro });

    expect(out).toMatchObject({ ok: false });
    expect(out.ok ? '' : out.reason).toContain('router');
  });

  it('refuses a page that already exists', async () => {
    const out = await newPage(project({ 'package.json': pkg(['astro']), 'src/pages/about.astro': 'x' }), { route: 'about', item: null, catalog, pro: noPro });

    expect(out).toMatchObject({ ok: false });
  });

  it('refuses an empty, dynamic or pro item request', async () => {
    const files = project({ 'package.json': pkg(['astro']) });

    expect(await newPage(files, { route: ' / ', item: null, catalog, pro: noPro })).toMatchObject({ ok: false });
    expect(await newPage(files, { route: '[id]', item: null, catalog, pro: noPro })).toMatchObject({ ok: false });
    expect(await newPage(files, { route: 'x', item: 'no-such-item', catalog, pro: noPro })).toMatchObject({ ok: false });
  });

  it('refuses Nuxt without a pages folder', async () => {
    const out = await newPage(project({ 'package.json': pkg(['nuxt', 'vue']) }), { route: 'about', item: null, catalog, pro: noPro });

    expect(out).toMatchObject({ ok: false });
  });
});

const LANDING = catalog.items.find((entry) => entry.id === 'landing')!;
const KIT = { 'package.json': pkg(['@sveltejs/kit', 'svelte']) };
const noPro = async () => ({ ok: false as const, reason: 'no pro', refusal: null });

describe('newPage from a composed page', () => {
  it.each([
    ['sveltekit', KIT, 'src/routes/home/+page.svelte', 'src/lib/components/feega/'],
    ['next', { 'package.json': pkg(['next', 'react']), 'app/layout.tsx': '', 'tsconfig.json': '{}' }, 'app/home/page.tsx', 'src/components/feega/'],
    ['astro', { 'package.json': pkg(['astro']) }, 'src/pages/home.astro', 'src/components/feega/'],
    ['nuxt', { 'package.json': pkg(['nuxt', 'vue']), 'pages/index.vue': '' }, 'pages/home.vue', 'components/feega/']
  ])('%s writes every part as its own file and renders them in order', async (_name, files, pageFile, dir) => {
    const out = await newPage(project(files), { route: 'home', item: 'landing', catalog, pro: noPro });

    expect(out.ok).toBe(true);
    const written = paths(out);
    for (const id of LANDING.parts) {
      const component = catalog.items.find((entry) => entry.id === id)!.component;
      expect(written.some((path) => path.startsWith(`${dir}${component}.`))).toBe(true);
    }
    const page = out.ok ? out.changes.find((c) => c.path === pageFile)! : null;
    expect(page?.before).toBe('');
    const tags = LANDING.parts.map((id) => page!.after.indexOf(catalog.items.find((entry) => entry.id === id)!.component + ' />'));
    expect(tags.every((at) => at > 0)).toBe(true);
    expect(tags).toEqual([...tags].sort((a, b) => a - b));
  });

  it('reuses a part whose file is already in the project', async () => {
    const footer = catalog.items.find((entry) => entry.id === 'footer')!.files.svelte[0].text;
    const out = await newPage(project({ ...KIT, 'src/app.css': '', 'src/lib/components/feega/Footer.svelte': footer }), { route: 'home', item: 'landing', catalog, pro: noPro });

    expect(paths(out)).not.toContain('src/lib/components/feega/Footer.svelte');
    expect(paths(out)).not.toContain('src/lib/components/feega/Footer2.svelte');
    expect(out.ok && out.changes.find((c) => c.path.endsWith('+page.svelte'))!.after).toContain('<Footer />');
  });

  it('fetches pro parts through the pro path', async () => {
    const pro = { ...catalog.items.find((entry) => entry.id === 'navbar')!, id: 'pro-nav', component: 'ProNav', tier: 'pro' as const, files: { svelte: [], react: [], vue: [], astro: [] } };
    const page = { ...LANDING, id: 'pro-home', tier: 'pro' as const, parts: ['pro-nav', 'footer'] };
    const withPro = { ...catalog, items: [...catalog.items, pro, page] };
    const asked: string[] = [];
    const fetchPro = async (item: { id: string }) => {
      asked.push(item.id);
      return { ok: true as const, item: { ...pro, files: { ...pro.files, svelte: [{ name: 'ProNav.svelte', text: '<nav>pro</nav>\n' }] } } };
    };

    const out = await newPage(project(KIT), { route: 'home', item: 'pro-home', catalog: withPro, pro: fetchPro });

    expect(asked).toEqual(['pro-nav']);
    expect(paths(out)).toContain('src/lib/components/feega/ProNav.svelte');
  });

  it('stops with the pro refusal when a pro part is refused', async () => {
    const pro = { ...catalog.items.find((entry) => entry.id === 'navbar')!, id: 'pro-nav', component: 'ProNav', tier: 'pro' as const };
    const page = { ...LANDING, id: 'pro-home', tier: 'pro' as const, parts: ['pro-nav'] };

    const out = await newPage(project(KIT), { route: 'home', item: 'pro-home', catalog: { ...catalog, items: [...catalog.items, pro, page] }, pro: noPro });

    expect(out).toMatchObject({ ok: false, reason: 'no pro' });
  });
});
