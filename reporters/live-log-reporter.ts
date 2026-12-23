/**
 * Live run log for people: one readable line per event, written while the run is going, so anyone can follow a long
 * run from another terminal (`tail -f` / `Get-Content -Wait`) without opening the Playwright output.
 *
 *   14:05:12  Started: TODO-102 Complete Filter in DEV - 4 tests
 *   14:05:13  [1/4] TODO-102-001 Completing an item updates the counter
 *   14:05:15        TODO-102-001 Step 1 PASSED: Added 3 items ...
 *   14:05:16        PASSED in 3s
 *   14:05:30  Finished: 4 passed, 0 failed, 0 skipped in 18s
 *
 * Files: <LIVE_LOG_DIR or the user's local app data>/playwright-qa-framework/logs/<start>-<label>.log, plus a .json
 * status next to it (progress, counts). Only test titles, what the tests print and error summaries are written.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { FullResult, Reporter, Suite, TestCase, TestError, TestResult } from '@playwright/test/reporter';

export const LOG_DIR = process.env.LIVE_LOG_DIR
  || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), '.local', 'share'), 'playwright-qa-framework', 'logs');
const KEEP_RUNS = 40;

export function duration(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${s % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
}
const clock = (d = new Date()) => d.toTimeString().slice(0, 8);
const oneLine = (text: string, max = 400) => {
  const flat = text.replace(/\x1b\[[0-9;]*m/g, '').replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 3)}...` : flat;
};
const slug = (text: string) => text.replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'run';

type Status = {
  title: string; environment: string; startedAt: string; finishedAt?: string;
  state: 'running' | 'passed' | 'failed' | 'interrupted' | 'timedout';
  total: number; done: number; passed: number; failed: number; skipped: number; current?: string;
};

export default class LiveLogReporter implements Reporter {
  private file = '';
  private status!: Status;
  private index = new Map<TestCase, number>();
  private started = Date.now();

  printsToStdio() { return false; }

  onBegin(_config: unknown, suite: Suite) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    const environment = (process.env.TEST_ENV || 'DEV').toUpperCase();
    const title = process.env.RUN_LABEL || 'Playwright run';
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
    this.file = path.join(LOG_DIR, `${stamp}-${slug(`${environment}-${title}`)}.log`);
    const tests = suite.allTests();
    tests.forEach((t, i) => this.index.set(t, i + 1));
    this.status = { title, environment, startedAt: new Date().toISOString(), state: 'running', total: tests.length, done: 0, passed: 0, failed: 0, skipped: 0 };
    this.write(`Started: ${title} in ${environment} - ${tests.length} test${tests.length === 1 ? '' : 's'}`);
    this.save();
    this.prune();
  }

  onTestBegin(test: TestCase) {
    this.status.current = `[${this.index.get(test) || '?'}/${this.status.total}] ${test.title}`;
    this.write(this.status.current);
    this.save();
  }

  onStdOut(chunk: string | Buffer) { this.output(chunk); }
  onStdErr(chunk: string | Buffer) { this.output(chunk); }

  onTestEnd(test: TestCase, result: TestResult) {
    this.status.done++;
    const took = duration(result.duration);
    if (result.status === 'passed') { this.status.passed++; this.write(`      PASSED in ${took}`); }
    else if (result.status === 'skipped') {
      this.status.skipped++;
      const reason = test.annotations.find(a => a.type === 'skip')?.description;
      this.write(`      SKIPPED${reason ? `: ${oneLine(reason, 200)}` : ''}`);
    } else {
      this.status.failed++;
      this.write(`      ${result.status === 'timedOut' ? 'TIMED OUT' : 'FAILED'} after ${took}${result.error?.message ? `: ${oneLine(result.error.message, 300)}` : ''}`);
    }
    this.status.current = undefined;
    this.save();
  }

  onError(error: TestError) {
    this.write(`ERROR outside the tests: ${oneLine(error.message || String(error.value || ''), 300)}`);
  }

  onEnd(result: FullResult) {
    const s = this.status;
    this.write(`Finished: ${s.passed} passed, ${s.failed} failed, ${s.skipped} skipped in ${duration(Date.now() - this.started)}`);
    s.state = result.status;
    s.finishedAt = new Date().toISOString();
    this.save();
  }

  /** What the tests print (step results), one line each, indented under the test. */
  private output(chunk: string | Buffer) {
    for (const line of chunk.toString().split(/\r?\n/)) {
      const text = oneLine(line);
      if (text && !/^\(node:\d+\) Warning|--trace-warnings/.test(text)) this.write(`      ${text}`);
    }
  }

  private write(text: string) {
    if (this.file) fs.appendFileSync(this.file, `${clock()}  ${text}\n`, 'utf8');
  }

  private save() {
    if (this.file) fs.writeFileSync(this.file.replace(/\.log$/, '.json'), JSON.stringify(this.status, null, 2), 'utf8');
  }

  /** Keeps the newest KEEP_RUNS runs. */
  private prune() {
    try {
      const logs = fs.readdirSync(LOG_DIR).filter(f => f.endsWith('.log'))
        .map(f => ({ f, t: fs.statSync(path.join(LOG_DIR, f)).mtimeMs })).sort((a, b) => b.t - a.t).map(x => x.f);
      for (const old of logs.slice(KEEP_RUNS)) {
        fs.rmSync(path.join(LOG_DIR, old), { force: true });
        fs.rmSync(path.join(LOG_DIR, old.replace(/\.log$/, '.json')), { force: true });
      }
    } catch { /* keeping old logs is harmless */ }
  }
}
