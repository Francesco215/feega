import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { HEIGHT_MESSAGE, PREVIEW_SCRIPT, fittedHeight, measured, previewSize } from './live-preview';

const page = (body: string) => new JSDOM(`<!doctype html><html><head><style>body{background:#fafafa}</style></head><body>${body}</body></html>`).window.document;

describe('measured', () => {
  it('takes the background of the first painted part', () => {
    expect(measured(page('<p>a</p><section style="background:#008080">desk</section>')).background).toBe('rgb(0, 128, 128)');
  });

  it('falls back to the body background', () => {
    expect(measured(page('<p>plain</p>')).background).toBe('rgb(250, 250, 250)');
  });
});

describe('previewSize', () => {
  it('reads the height and background a preview posts', () => {
    expect(previewSize({ type: 'feega-preview-height', height: 312, background: 'rgb(0, 128, 128)' })).toEqual({ height: 312, background: 'rgb(0, 128, 128)' });
  });

  it('ignores other messages', () => {
    expect(previewSize({ type: 'other', height: 312 })).toBeNull();
    expect(previewSize(null)).toBeNull();
    expect(previewSize({ type: 'feega-preview-height', height: 0 })).toBeNull();
  });
});

describe('fittedHeight', () => {
  it('shrinks to a short item and caps a tall one', () => {
    expect(fittedHeight(300, 800)).toBe(300);
    expect(fittedHeight(2400, 800)).toBe(800);
  });
});

describe('PREVIEW_SCRIPT', () => {
  it('paints the page with the item background and posts it', async () => {
    const dom = new JSDOM('<!doctype html><html><body><section style="background:#008080">desk</section></body></html>', { runScripts: 'outside-only' });
    const posted: unknown[] = [];
    dom.window.eval('window.ResizeObserver = class { observe() {} };');
    dom.window.parent.postMessage = (data: unknown) => posted.push(data);
    dom.window.eval(PREVIEW_SCRIPT);
    dom.window.dispatchEvent(new dom.window.Event('load'));

    expect(dom.window.document.documentElement.style.background).toBe('rgb(0, 128, 128)');
    expect(posted[0]).toMatchObject({ type: HEIGHT_MESSAGE, background: 'rgb(0, 128, 128)' });
  });
});
