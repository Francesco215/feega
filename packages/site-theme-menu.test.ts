// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { closeOnLink } from './site-theme/menu.mjs';

const menu = () => {
  document.body.innerHTML = '<details class="sx-menu" open><summary>menu</summary><nav><a href="#docs"><span>docs</span></a><div class="icons"></div></nav></details>';
  const details = document.querySelector('details') as HTMLDetailsElement;
  closeOnLink(details);
  return details;
};

describe('mobile menu', () => {
  it('closes when a link in it is clicked', () => {
    const details = menu();
    (document.querySelector('a span') as HTMLElement).click();
    expect(details.open).toBe(false);
  });

  it('stays open when the click is not on a link', () => {
    const details = menu();
    (document.querySelector('.icons') as HTMLElement).click();
    expect(details.open).toBe(true);
  });
});
