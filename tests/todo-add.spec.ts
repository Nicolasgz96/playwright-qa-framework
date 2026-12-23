import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse/sync';
import { test } from '@playwright/test';
import { StepLog } from './support/step-log';
import { TodoPage } from './support/todo-page';

/**
 * TODO-101 Add todo items. Data-driven: one test per row of data/todo-add.csv, so a new scenario is a new CSV row.
 * Items are separated by "|"; leading and trailing spaces must be trimmed by the app.
 */
type Row = { id: string; items: string; expected_titles: string; expected_count: string };
const rows: Row[] = parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'todo-add.csv'), 'utf8'), {
  columns: true, skip_empty_lines: true, trim: false,
});

test.describe('TODO-101 Add todo items', () => {
  for (const row of rows) {
    test(`${row.id} Add "${row.items.trim()}"`, async ({ page }, info) => {
      const log = new StepLog(row.id, page, info);
      const todo = new TodoPage(page);
      const items = row.items.split('|');
      const expected = row.expected_titles.split('|');

      await log.guard(async () => {
        await todo.open();
        await todo.add(...items);

        await log.run(1, async () => {
          const shown = await todo.titlesOnceSettled(expected);
          const ok = JSON.stringify(shown) === JSON.stringify(expected);
          return { ok, actual: `Added ${items.length} item(s); the list shows ${JSON.stringify(shown)} (expected ${JSON.stringify(expected)}).`, screenshot: await log.shot(1, todo.items) };
        });

        await log.run(2, async () => {
          const count = (await todo.counter.innerText()).trim();
          return { ok: count === row.expected_count, actual: `Counter shows "${count}" (expected "${row.expected_count}").`, screenshot: await log.shot(2, todo.counter) };
        });
      });
    });
  }
});
