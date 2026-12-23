import { test } from '@playwright/test';
import { StepLog } from './support/step-log';
import { TodoPage } from './support/todo-page';

/** TODO-102 Complete: completing an item updates the counter, and the state survives a reload. */
test.describe('TODO-102 Complete todo items', () => {
  test('TODO-102-001 Completing an item updates the counter and survives a reload', async ({ page }, info) => {
    const log = new StepLog('TODO-102-001', page, info);
    const todo = new TodoPage(page);

    await log.guard(async () => {
      await todo.open();
      await todo.add('Buy milk', 'Walk the dog', 'Pay rent');

      await log.run(1, async () => {
        await todo.complete('Walk the dog');
        const done = await todo.item('Walk the dog').getAttribute('class');
        const count = (await todo.counter.innerText()).trim();
        return {
          ok: /completed/.test(done || '') && count === '2 items left',
          actual: `"Walk the dog" ${/completed/.test(done || '') ? 'is' : 'is NOT'} marked completed; counter shows "${count}" (expected "2 items left").`,
          screenshot: await log.shot(1, [todo.item('Walk the dog'), todo.counter]),
        };
      });

      await log.run(2, async () => {
        await page.reload();
        const done = await todo.item('Walk the dog').getAttribute('class');
        const count = (await todo.counter.innerText()).trim();
        return {
          ok: /completed/.test(done || '') && count === '2 items left',
          actual: `After a reload "Walk the dog" ${/completed/.test(done || '') ? 'is still' : 'is NOT'} completed; counter shows "${count}".`,
          screenshot: await log.shot(2, [todo.item('Walk the dog'), todo.counter]),
        };
      });
    });
  });
});
