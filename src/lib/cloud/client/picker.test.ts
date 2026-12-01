import { test } from 'vitest';
import assert from 'node:assert/strict';
import { refetchOnFocus, branchChoices, branchesMatching, byUpdate, enterBranch, openTarget, repoOf, reposMatching } from './picker';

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

test('the default branch comes first among the branches', () => {
  assert.deepEqual(branchChoices(['dev', 'main', 'next'], 'main'), ['main', 'dev', 'next']);
});

test('a default branch missing from the fetched list is still offered', () => {
  assert.deepEqual(branchChoices([], 'main'), ['main']);
});

test('without a known default branch the fetched list is kept as is', () => {
  assert.deepEqual(branchChoices(['dev', 'main'], ''), ['dev', 'main']);
});

test('the most recently updated repos are listed first', () => {
  const repos = [{ name: 'a', updated: '2026-01-01T00:00:00Z' }, { name: 'b', updated: '2026-06-01T00:00:00Z' }];
  assert.deepEqual(byUpdate(repos).map((r) => r.name), ['b', 'a']);
});

test('the branch search matches any part of the name, ignoring case', () => {
  assert.deepEqual(branchesMatching(['main', 'dev', 'feat/Search'], 'SEAR'), ['feat/Search']);
});

test('the default branch stays first among the matches', () => {
  assert.deepEqual(branchesMatching(branchChoices(['dev', 'main', 'feat/x'], 'main'), 'a'), ['main', 'feat/x']);
});

test('an empty branch search keeps every branch', () => {
  assert.deepEqual(branchesMatching(['main', 'dev'], ' '), ['main', 'dev']);
});

test('Enter keeps the selected branch when it still matches', () => {
  assert.equal(enterBranch(['main', 'dev'], 'dev'), 'dev');
});

test('Enter takes the first match when the selected branch is filtered out', () => {
  assert.equal(enterBranch(['feat/x', 'feat/y'], 'main'), 'feat/x');
});

test('Enter with no match gives nothing', () => {
  assert.equal(enterBranch([], 'main'), undefined);
});

test('the repo list refetches when the window regains focus on the picker', () => {
  const target = new EventTarget();
  let picking = true;
  let loads = 0;
  refetchOnFocus(target, () => picking, () => loads++);

  target.dispatchEvent(new Event('focus'));
  picking = false;
  target.dispatchEvent(new Event('focus'));

  assert.equal(loads, 1);
});
