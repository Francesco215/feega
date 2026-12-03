import { test } from 'vitest';
import assert from 'node:assert/strict';
import { envNoticeOf } from './env-notice';

const text = (s: string) => new TextEncoder().encode(s);

test('a repository with an env example and no env file is told it needs values Cloud does not have', () => {
  const notice = envNoticeOf({ 'env.example': text('MONGODB_URI=ADD_YOUR_OWN\nNEXTAUTH_URL=http://localhost:3000\nNEXTAUTH_SECRET=\n# GOOGLE_ID=x\n') });

  assert.match(notice as string, /MONGODB_URI/);
  assert.match(notice as string, /NEXTAUTH_SECRET/);
  assert.doesNotMatch(notice as string, /NEXTAUTH_URL|GOOGLE_ID/);
  assert.match(notice as string, /database/);
});

test('a database variable is named as a database, other missing values are not', () => {
  assert.doesNotMatch(envNoticeOf({ '.env.example': text('API_KEY=changeme') }) as string, /database/);
});

test('no notice when an env file ships or every example value is filled', () => {
  assert.equal(envNoticeOf({ '.env.example': text('A=changeme'), '.env': text('A=1') }), null);
  assert.equal(envNoticeOf({ '.env.example': text('PORT=3000') }), null);
  assert.equal(envNoticeOf({ 'package.json': text('{}') }), null);
});
