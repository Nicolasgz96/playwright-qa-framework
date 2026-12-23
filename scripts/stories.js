/*
 * Reads config/stories.json, the single list of stories the runner can test, and works out what one run covers.
 *
 *   const { plan } = require('./stories');
 *   plan('TODO-102', 'DEV', { part: 'Filter' }) -> { story, label, parts, notSelected, omitted, specs }
 *
 * A story runs only its own tests, so stories never mix. A part that cannot run in this environment (the change it
 * tests, needsChange, is not deployed there) is an error when that story is asked for, and is left out and named
 * when Regression runs: a run never silently does less than asked.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const REGRESSION = 'Regression';

const readJson = file => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
const storyKeys = all => Object.keys(all).filter(key => !key.startsWith('_'));

/** Why a part cannot run in this environment, or '' when it can. */
function reasonNotRun(part, environment, approved) {
  if (!part.needsChange) return '';
  const change = approved[part.needsChange];
  if (!change) throw new Error(`${part.needsChange} has no entry in config/approved-changes.json`);
  return (change.deployedIn || []).includes(environment) ? '' : `${part.needsChange} is not deployed in ${environment} yet`;
}

function plan(storyArg, environmentArg, options = {}, all = readJson('config/stories.json'), approved = readJson('config/approved-changes.json')) {
  const environment = String(environmentArg || '').toUpperCase();
  const keys = storyKeys(all);
  const regression = String(storyArg || '').toLowerCase() === REGRESSION.toLowerCase();
  const asked = regression ? REGRESSION : keys.find(k => k.toLowerCase() === String(storyArg || '').toLowerCase());
  if (!asked) throw new Error(`Unknown story "${storyArg}". Use one of: ${[...keys, REGRESSION].join(', ')}.`);
  const partArg = String(options.part || '');
  if (regression && partArg) throw new Error('--part does not apply to Regression: it runs every part of every story.');

  const chosen = [];
  const notSelected = [];
  for (const story of regression ? keys : [asked]) {
    const storyParts = Object.keys(all[story].parts);
    let selected = storyParts;
    if (partArg) {
      const match = storyParts.find(p => p.toLowerCase() === partArg.toLowerCase());
      if (!match) throw new Error(`${story} has no part "${partArg}". Its parts: ${storyParts.join(', ')}.`);
      selected = [match];
    }
    for (const part of storyParts) (selected.includes(part) ? chosen : notSelected).push({ story, part });
  }

  const parts = [];
  const omitted = [];
  for (const { story, part } of chosen) {
    const settings = all[story].parts[part];
    const reason = reasonNotRun(settings, environment, approved);
    if (reason && !regression) throw new Error(`${story} ${part} cannot run in ${environment}: ${reason}.`);
    if (reason) omitted.push({ story, part, reason });
    else parts.push({ story, part, checks: settings.checks, specs: settings.specs });
  }
  if (!parts.length) throw new Error(`${asked} has nothing to run in ${environment}.`);

  return {
    story: asked,
    label: regression ? REGRESSION : `${asked} ${parts.map(p => p.part).join(' ')}`,
    parts,
    notSelected,
    omitted,
    specs: [...new Set(parts.flatMap(p => p.specs))],
  };
}

module.exports = { plan, storyKeys, readJson, REGRESSION };
