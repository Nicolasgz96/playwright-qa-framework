import { test } from '@playwright/test';
import { StepLog } from './support/step-log';
import { TodoPage } from './support/todo-page';

/** TODO-102 Filter: Active and Completed show the right items, and Clear completed removes the completed ones. */
test.describe('TODO-102 Filter todo items', () => {
  test('TODO-102-002 Filters show the right items and Clear completed removes them', async ({ page }, info) => {
    const log = new StepLog('TODO-102-002', page, info);
    const todo = new TodoPage(page);
    const same = (a: string[], b: string[]) => JSON.stringify(a) === JSON.stringify(b);

    await log.guard(async () => {
      await todo.open();
      await todo.add('Buy milk', 'Walk the dog', 'Pay rent');
      await todo.complete('Buy milk');

      await log.run(1, async () => {
        await todo.filter('Active').click();
        const expected = ['Walk the dog', 'Pay rent'];
        const shown = await todo.titlesOnceSettled(expected);
        return { ok: same(shown, expected), actual: `Active shows ${JSON.stringify(shown)} (expected ${JSON.stringify(expected)}).`, screenshot: await log.shot(1, todo.items) };
      });

      await log.run(2, async () => {
        await todo.filter('Completed').click();
        const shown = await todo.titlesOnceSettled(['Buy milk']);
        return { ok: same(shown, ['Buy milk']), actual: `Completed shows ${JSON.stringify(shown)} (expected ["Buy milk"]).`, screenshot: await log.shot(2, todo.items) };
      });

      await log.run(3, async () => {
        await todo.filter('All').click();
        await todo.clearCompleted.click();
        const expected = ['Walk the dog', 'Pay rent'];
        const shown = await todo.titlesOnceSettled(expected);
        return { ok: same(shown, expected), actual: `After Clear completed, All shows ${JSON.stringify(shown)} (expected ${JSON.stringify(expected)}).`, screenshot: await log.shot(3, todo.items) };
      });
    });
  });
});
