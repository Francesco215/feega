import { describe, expect, it } from 'vitest';
import { isRedirect } from '@sveltejs/kit';
import { GET } from './+server';

describe('/open', () => {
  it('sends a review link to its project page', () => {
    try {
      GET({ url: new URL('https://oh.feega.app/open?repo=ada/site&ref=main') } as never);
    } catch (error) {
      expect(isRedirect(error) && error.location).toBe('/app/p/ada--site?ref=main');
      return;
    }
    throw new Error('no redirect');
  });
});
