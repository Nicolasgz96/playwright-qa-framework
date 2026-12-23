import { expect, type Locator, type Page } from '@playwright/test';

/** The TodoMVC page: locators and the few actions the tests share. */
export class TodoPage {
  readonly newTodo: Locator;
  readonly items: Locator;
  readonly titles: Locator;
  readonly counter: Locator;
  readonly clearCompleted: Locator;

  constructor(readonly page: Page) {
    this.newTodo = page.getByPlaceholder('What needs to be done?');
    this.items = page.getByTestId('todo-item');
    this.titles = page.getByTestId('todo-title');
    this.counter = page.getByTestId('todo-count');
    this.clearCompleted = page.getByRole('button', { name: 'Clear completed' });
  }

  async open() {
    await this.page.goto('');
  }

  async add(...titles: string[]) {
    for (const title of titles) {
      await this.newTodo.fill(title);
      await this.newTodo.press('Enter');
    }
  }

  item(title: string) {
    return this.items.filter({ hasText: title });
  }

  async complete(title: string) {
    await this.item(title).getByRole('checkbox', { name: 'Toggle Todo' }).check();
  }

  filter(name: 'All' | 'Active' | 'Completed') {
    return this.page.getByRole('link', { name, exact: true });
  }

  async visibleTitles() {
    return (await this.titles.allTextContents()).map(t => t.trim());
  }

  /** Waits up to 5 s for the list to show `expected` (filters and adds update it asynchronously), then returns what it shows. */
  async titlesOnceSettled(expected: string[]) {
    await expect(this.titles).toHaveText(expected, { timeout: 5_000 }).catch(() => undefined);
    return this.visibleTitles();
  }
}
