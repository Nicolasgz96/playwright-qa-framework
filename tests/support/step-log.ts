/**
 * Step-by-step results of one test case, in the shape a test management tool expects: each step's status, its
 * actual result in plain words and a screenshot with a red outline around what to look at.
 * One JSON file per test case in results/<ENV>/, next to its screenshots. scripts/run.js prints them after a run; in a
 * real project a small script uploads them as step results to the test cycle of the story.
 */
import fs from 'fs';
import path from 'path';
import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';
import { screenshotWithHighlight } from './highlight';

export type StepStatus = 'passed' | 'failed' | 'skipped';
export type StepResult = { step: number; status: StepStatus; actual: string; screenshot?: string };
export type StepOutcome = { ok: boolean; actual: string; screenshot?: string };

export class StepLog {
  readonly steps: StepResult[] = [];
  private readonly dir: string;

  constructor(private readonly id: string, private readonly page: Page, private readonly info: TestInfo) {
    this.dir = path.join(__dirname, '..', '..', 'results', (process.env.TEST_ENV || 'DEV').toUpperCase());
  }

  /**
   * Runs the whole test body and always writes the result file. If the body stops, the next step is recorded as
   * failed with the reason, so an older result is never kept silently.
   */
  async guard(body: () => Promise<void>) {
    try {
      await body();
    } catch (error) {
      const next = Math.max(0, ...this.steps.map(s => s.step)) + 1;
      let screenshot: string | undefined;
      try { screenshot = await this.shot(next, [], '-error'); } catch { /* page may be gone */ }
      this.add(next, 'failed', `The test stopped before this step: ${(error as Error).message.split('\n')[0]}`, screenshot);
    } finally {
      this.save();
    }
  }

  /** Runs one step; an unexpected error fails that step (with the error as actual result) instead of the whole test. */
  async run(step: number, body: () => Promise<StepOutcome>) {
    try {
      const outcome = await body();
      this.add(step, outcome.ok ? 'passed' : 'failed', outcome.actual, outcome.screenshot);
    } catch (error) {
      let screenshot: string | undefined;
      try { screenshot = await this.shot(step, [], '-error'); } catch { /* page may be gone */ }
      this.add(step, 'failed', `The step could not be completed: ${(error as Error).message.split('\n')[0]}`, screenshot);
    }
  }

  /** Screenshot with a red outline around `targets`, saved next to the step results and attached to the report. */
  async shot(step: number, targets: Locator | Locator[], suffix = ''): Promise<string> {
    fs.mkdirSync(this.dir, { recursive: true });
    const file = path.join(this.dir, `${this.id}-step${step}${suffix}.png`);
    await screenshotWithHighlight(this.page, targets, { path: file });
    await this.info.attach(`${this.id} step ${step}${suffix}`, { path: file, contentType: 'image/png' });
    return path.basename(file);
  }

  private add(step: number, status: StepStatus, actual: string, screenshot?: string) {
    this.steps.push({ step, status, actual, screenshot });
    // Shown live by reporters/live-log-reporter.ts and in the console.
    console.log(`${this.id} Step ${step} ${status.toUpperCase()}: ${actual}`);
  }

  private save() {
    fs.mkdirSync(this.dir, { recursive: true });
    fs.writeFileSync(path.join(this.dir, `${this.id}.json`), JSON.stringify({
      id: this.id, environment: (process.env.TEST_ENV || 'DEV').toUpperCase(), runId: process.env.QA_RUN_ID || '',
      title: this.info.title, finishedAt: new Date().toISOString(), steps: this.steps,
    }, null, 2));
    const failed = this.steps.filter(s => s.status === 'failed');
    const lines = this.steps.map(s => `Step ${s.step} ${s.status.toUpperCase()}: ${s.actual}`).join('\n');
    // Soft: every step is recorded even when an earlier one failed; the test still fails at the end.
    expect.soft(failed.length, `${this.id}\n${lines}`).toBe(0);
  }
}
