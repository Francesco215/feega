import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openTarget, repoOf, reposMatching } from './picker.js';

const REPOS = [
  { name: 'acme/site', private: true, branch: 'main' },
  { name: 'acme/docs', private: false, branch: 'trunk' },
  { name: 'SafdarJamal/vite-template-react', private: false, branch: 'main' }
];

test('a GitHub URL with a tree path gives the repo and the branch', () => {
  assert.deepEqual(repoOf('https://github.com/acme/site/tree/dev'), { repo: 'acme/site', ref: 'dev' });
});

test('the search matches any part of the name, ignoring case', () => {
  assert.deepEqual(reposMatching(REPOS, 'VITE').map((r) => r.name), ['SafdarJamal/vite-template-react']);
});

test('an empty search keeps every repo', () => {
  assert.equal(reposMatching(REPOS, '  ').length, REPOS.length);
});

test('the default branch is left out of what the editor opens', () => {
  assert.equal(openTarget('acme/docs', 'trunk', 'trunk'), 'acme/docs');
});

test('another branch is opened as repo@branch', () => {
  assert.equal(openTarget('acme/docs', 'feature', 'trunk'), 'acme/docs@feature');
});
