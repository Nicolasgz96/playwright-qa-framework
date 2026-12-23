import { expect, test } from '@playwright/test';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { problemsFor } = require('../../scripts/check-repo-safety');

test('saved sessions, run output, traces and workbooks are refused by path', () => {
  for (const file of ['playwright/.auth/dev.json', 'results/DEV/TODO-101-001.json', 'test-results/x/trace.zip', 'data/source.xlsx', '.env']) {
    expect(problemsFor(file, '').length, file).toBeGreaterThan(0);
  }
  expect(problemsFor('.env.example', '')).toHaveLength(0);
  expect(problemsFor('data/todo-add.csv', 'id,items')).toHaveLength(0);
});

test('credentials are found in content, with their line number', () => {
  const token = 'ghp_' + 'a'.repeat(36);
  expect(problemsFor('notes.md', `line one\ntoken ${token}`)).toEqual(['notes.md:2: looks like a GitHub token']);
  expect(problemsFor('key.pem', '-----BEGIN RSA ' + 'PRIVATE KEY-----')).toHaveLength(1);
});
