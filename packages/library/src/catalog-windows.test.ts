import { describe, expect, it, vi } from 'vitest';

const posix = (path: string) => path.replaceAll('\\', '/');

vi.mock('node:path', async () => {
	const path = await vi.importActual<typeof import('node:path')>('node:path');
	return { ...path.win32, default: path.win32 };
});

vi.mock('node:fs', async () => {
	const fs = await vi.importActual<typeof import('node:fs')>('node:fs');
	const readFileSync = (path: string, ...rest: unknown[]) => (fs.readFileSync as (...args: unknown[]) => unknown)(posix(path), ...rest);
	const readdirSync = (path: string, ...rest: unknown[]) => (fs.readdirSync as (...args: unknown[]) => unknown)(posix(path), ...rest);
	return { ...fs, default: { ...fs, readFileSync, readdirSync }, readFileSync, readdirSync };
});

describe('buildCatalog on Windows', () => {
	it('names each file without the folders of its backslash path', async () => {
		const { buildCatalog } = await import('./catalog');
		const pricing = buildCatalog().items.find((item) => item.id === 'pricing')!;

		expect(pricing.files.astro.map((file) => file.name)).toEqual(['Pricing.astro']);
		expect(pricing.files.react.map((file) => file.name)).toEqual(['Pricing.tsx', 'Pricing.css']);
	});
});
