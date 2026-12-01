import { describe, expect, it } from 'vitest';
import { shadowCss } from './shadow-css';

describe('shadowCss', () => {
  it('moves document-level selectors onto the shadow host', () => {
    expect(shadowCss(':root { --a: 1; }')).toContain(':host { --a: 1; }');
    expect(shadowCss('html,\nbody { margin: 0; }')).toContain(':host,\n:host { margin: 0; }');
    expect(shadowCss('body.phone #bar { x: 1; }')).toContain(':host(.phone) #bar { x: 1; }');
  });

  it('leaves class names, ids and values that only contain the words alone', () => {
    const css = '.update-notice .body, .onb-body, #body-x { font: var(--body); }';

    expect(shadowCss(css)).toContain(css);
  });

  it('resets everything the page would pass down and pins the host to the viewport', () => {
    const css = shadowCss('');

    expect(css.indexOf('all: initial')).toBeGreaterThanOrEqual(0);
    expect(css).toContain('position: fixed');
  });
});
