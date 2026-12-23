#!/usr/bin/env node
/*
 * Fails when something that must never reach GitHub is about to be (or already is) in the repository:
 * saved sessions, keys, tokens, traces, run output and workbooks.
 *
 *   node scripts/check-repo-safety.js
 *
 * It checks every file git would commit: tracked files plus new files that .gitignore does not exclude.
 * Runs on every push (.github/workflows/validate.yml) and can be run locally before a commit.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');

// Files that must never be in the repository, whatever they contain.
const FORBIDDEN_PATHS = [
  [/^playwright\/\.auth\//, 'saved login session'],
  [/(^|\/)\.env(\.(?!example$)[^/]*)?$/, 'environment file with secrets'],
  [/^(results|playwright-report|test-results|blob-report)\//, 'local run output'],
  [/(^|\/)trace(\.zip)?$|\.trace$/i, 'Playwright trace (contains session cookies)'],
  [/\.har$/i, 'browser network recording (contains session cookies)'],
  [/\.(xlsx|xls|zip)$/i, 'workbook or package'],
];

// Content that looks like a credential.
const SECRET_PATTERNS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'],
  [/\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{40,}\b/, 'GitHub token'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'AWS access key'],
  [/\b00D[A-Za-z0-9]{12,15}![A-Za-z0-9._]{40,}/, 'Salesforce session id'],
  [/"name"\s*:\s*"(sid|session|SESSION)"\s*,\s*"value"\s*:\s*"[^"]{20,}"/, 'session cookie'],
];

const MAX_SCAN_BYTES = 5 * 1024 * 1024;

function filesGitWouldCommit() {
  const output = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, maxBuffer: 512 * 1024 * 1024 });
  return [...new Set(output.toString('utf8').split('\0').filter(Boolean))].filter(file => fs.existsSync(path.join(root, file)));
}

/** Problems of one file: its path, and (for text files) its content. Exported for tests/unit. */
function problemsFor(posixPath, text) {
  const problems = [];
  for (const [pattern, what] of FORBIDDEN_PATHS) {
    if (pattern.test(posixPath)) problems.push(`${posixPath}: ${what} must not be in the repository`);
  }
  if (typeof text === 'string') {
    for (const [pattern, what] of SECRET_PATTERNS) {
      const match = text.match(pattern);
      if (match) problems.push(`${posixPath}:${text.slice(0, match.index).split('\n').length}: looks like a ${what}`);
    }
  }
  return problems;
}

function main() {
  const problems = [];
  const allFiles = filesGitWouldCommit();
  const files = allFiles.filter(file => !file.startsWith('node_modules/'));
  if (files.length < allFiles.length) problems.push('node_modules/: dependencies must not be in the repository (check .gitignore)');
  for (const file of files) {
    const full = path.join(root, file);
    const handle = fs.openSync(full, 'r');
    const buffer = Buffer.alloc(Math.min(fs.statSync(full).size, MAX_SCAN_BYTES));
    fs.readSync(handle, buffer, 0, buffer.length, 0);
    fs.closeSync(handle);
    const binary = buffer.subarray(0, 8000).includes(0);
    problems.push(...problemsFor(file.split(path.sep).join('/'), binary ? undefined : buffer.toString('utf8')));
  }

  if (problems.length) {
    console.error(`Repository safety check FAILED (${problems.length}):`);
    for (const problem of problems) console.error(`  - ${problem}`);
    console.error('Remove these files or values (and add the file to .gitignore). If a real key was pushed, revoke it: deleting the file does not remove it from git history.');
    process.exit(1);
  }
  console.log(`Repository safety check passed: ${files.length} files, no sessions, keys, traces or workbooks.`);
}

module.exports = { problemsFor };
if (require.main === module) main();
