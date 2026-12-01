import { describe, expect, it } from 'vitest';
import { pageUrlOf, routeOf } from './app-address';

describe('an app served at the root', () => {
  const app = 'http://127.0.0.1:5173/';

  it('opens a route at that path', () => {
    expect(pageUrlOf('/about?x=1', app)).toBe('http://127.0.0.1:5173/about?x=1');
  });

  it('reports the path as the route', () => {
    expect(routeOf('/about', app)).toBe('/about');
  });
});

describe('an app served under a path prefix', () => {
  const app = 'http://localhost:4700/preview/5173/';

  it('opens a route under the prefix', () => {
    expect(pageUrlOf('/', app)).toBe('http://localhost:4700/preview/5173/');
    expect(pageUrlOf('/blog/post', app)).toBe('http://localhost:4700/preview/5173/blog/post');
  });

  it('reports the path without the prefix', () => {
    expect(routeOf('/preview/5173/blog/post', app)).toBe('/blog/post');
    expect(routeOf('/preview/5173/', app)).toBe('/');
    expect(routeOf('/preview/5173', app)).toBe('/');
  });

  it('keeps a path outside the prefix as it is', () => {
    expect(routeOf('/elsewhere', app)).toBe('/elsewhere');
  });
});
