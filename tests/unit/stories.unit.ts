import { expect, test } from '@playwright/test';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { plan } = require('../../scripts/stories');

const stories = {
  'A-1': { title: 'A', parts: { One: { checks: 'one', specs: ['tests/a1.spec.ts'] } } },
  'B-2': {
    title: 'B',
    parts: {
      New: { checks: 'new', specs: ['tests/b-new.spec.ts'], needsChange: 'B-2' },
      Old: { checks: 'old', specs: ['tests/b-old.spec.ts'] },
    },
  },
};
const approved = { 'B-2': { deployedIn: ['DEV'] } };

test('a story runs only its own specs', () => {
  expect(plan('a-1', 'qa', {}, stories, approved).specs).toEqual(['tests/a1.spec.ts']);
});

test('--part picks one part and names the others as not selected', () => {
  const p = plan('B-2', 'DEV', { part: 'old' }, stories, approved);
  expect(p.specs).toEqual(['tests/b-old.spec.ts']);
  expect(p.notSelected).toEqual([{ story: 'B-2', part: 'New' }]);
});

test('asking for a part that is not deployed in the environment is an error', () => {
  expect(() => plan('B-2', 'QA', { part: 'New' }, stories, approved)).toThrow('B-2 is not deployed in QA yet');
});

test('Regression leaves out undeployed parts and names them', () => {
  const p = plan('Regression', 'QA', {}, stories, approved);
  expect(p.specs).toEqual(['tests/a1.spec.ts', 'tests/b-old.spec.ts']);
  expect(p.omitted).toEqual([{ story: 'B-2', part: 'New', reason: 'B-2 is not deployed in QA yet' }]);
});

test('unknown stories and parts are errors', () => {
  expect(() => plan('C-3', 'DEV', {}, stories, approved)).toThrow('Unknown story "C-3"');
  expect(() => plan('A-1', 'DEV', { part: 'Two' }, stories, approved)).toThrow('A-1 has no part "Two"');
  expect(() => plan('Regression', 'DEV', { part: 'One' }, stories, approved)).toThrow('--part does not apply');
});
