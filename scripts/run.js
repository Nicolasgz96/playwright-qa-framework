#!/usr/bin/env node
/*
 * Single entry point: runs one story (or Regression) in one environment and prints each test case's steps.
 *
 *   node scripts/run.js DEV --story TODO-101
 *   node scripts/run.js DEV --story TODO-102 --part Filter
 *   node scripts/run.js DEV --story Regression [--headed]
 *   node scripts/run.js --list
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { plan, storyKeys, readJson, REGRESSION } = require('./stories');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const option = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : ''; };

if (args[0] === '--list') {
  const all = readJson('config/stories.json');
  for (const key of storyKeys(all)) {
    console.log(`${key}  ${all[key].title}`);
    for (const [part, settings] of Object.entries(all[key].parts)) console.log(`    --part ${part.padEnd(10)} ${settings.checks}`);
  }
  console.log(`${REGRESSION}  every part of every story above`);
  process.exit(0);
}

const environment = String(args[0] || '').toUpperCase();
if (!readJson('config/environments.json')[environment]) {
  console.error('Usage: node scripts/run.js <DEV|QA> --story <story|Regression> [--part <part>] [--headed]');
  process.exit(1);
}

let runPlan;
try {
  runPlan = plan(option('--story'), environment, { part: option('--part') });
} catch (error) {
  console.error(`ERROR: ${error.message}`);
  process.exit(1);
}

console.log(`Run: ${runPlan.label} in ${environment}`);
for (const p of runPlan.parts) console.log(`  ${p.story} ${p.part}: ${p.checks}`);
for (const o of runPlan.omitted) console.log(`  Left out: ${o.story} ${o.part} (${o.reason})`);

const runId = new Date().toISOString();
const result = spawnSync('npx', ['playwright', 'test', ...runPlan.specs, ...(args.includes('--headed') ? ['--headed'] : [])], {
  cwd: ROOT,
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, TEST_ENV: environment, RUN_LABEL: runPlan.label, QA_RUN_ID: runId },
});

// Step-by-step summary of this run, from the files tests/support/step-log.ts writes.
const resultsDir = path.join(ROOT, 'results', environment);
const files = fs.existsSync(resultsDir) ? fs.readdirSync(resultsDir).filter(f => f.endsWith('.json')).sort() : [];
console.log(`\nResults (${path.relative(ROOT, resultsDir)}):`);
for (const file of files) {
  const testCase = JSON.parse(fs.readFileSync(path.join(resultsDir, file), 'utf8'));
  if (testCase.runId !== runId) continue;
  const failed = testCase.steps.filter(s => s.status === 'failed').length;
  console.log(`  ${testCase.id}: ${failed ? 'FAIL' : 'PASS'} (${testCase.steps.length} steps, ${failed} failed)`);
  for (const s of testCase.steps.filter(s => s.status !== 'passed')) console.log(`      step ${s.step} ${s.status}: ${s.actual}`);
}
process.exit(result.status ?? 1);
