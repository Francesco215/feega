import { describe, expect, it } from 'vitest';
import { isRedirect } from '@sveltejs/kit';
import { GET as cloud } from './+server';
import { GET as open } from './open/+server';

const SEE_OTHER = 303;

function target(handler: (event: never) => unknown, path: string) {
  try {
    handler({ url: new URL(`https://oh.feega.app${path}`) } as never);
  } catch (error) {
    if (isRedirect(error)) {
      return { status: error.status, location: error.location };
    }
    throw error;
  }
  throw new Error('no redirect');
}

describe('the old Cloud addresses', () => {
  it('sends /app/cloud to the projects page', () => {
    expect(target(cloud, '/app/cloud')).toEqual({ status: SEE_OTHER, location: '/app' });
  });

  it('sends /app/cloud?x to the projects page too', () => {
    expect(target(cloud, '/app/cloud?x=1').location).toBe('/app');
  });

  it('sends a review link to its project page, keeping branch, room and page', () => {
    expect(target(open, '/app/cloud/open?repo=ada/site&ref=feat/x&room=r1&path=/pricing')).toEqual({
      status: SEE_OTHER,
      location: '/app/p/ada--site?ref=feat%2Fx&room=r1&path=%2Fpricing'
    });
  });

  it('sends a review link with no valid repo to the repo picker', () => {
    expect(target(open, '/app/cloud/open').location).toBe('/app/p/new');
  });
});
