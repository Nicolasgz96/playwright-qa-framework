# Playwright QA framework

A small, runnable version of the end-to-end test framework I built and use as a QA engineer on an enterprise Salesforce project. The real suite is client work and stays private. This repository shows the same structure and ideas against Playwright's public [TodoMVC demo](https://demo.playwright.dev/todomvc), so anyone can clone it and run it.

## What it shows

- **One command per story.** Each user story (`config/stories.json`) lists its parts and the specs that test them. `node scripts/run.js DEV --story TODO-101` runs only that story's tests, so a developer can check just the story they are working on. `--story Regression` runs every story.
- **Tests only run where the change is deployed.** `config/approved-changes.json` says in which environments each change is deployed. Asking for a story whose change isn't deployed is an error; Regression leaves those parts out and names them, so a run never silently does less than asked.
- **Data-driven tests.** `tests/todo-add.spec.ts` creates one test per row of `data/todo-add.csv`. A new scenario is a new CSV row, not new code.
- **Step-by-step results with evidence.** `tests/support/step-log.ts` records each step's Pass/Fail, the actual result in plain words and a screenshot with a red outline around what to look at. A failed step doesn't stop the rest of the test, so you see every problem in one run. These are the step results I upload to the test management tool (Pass/Fail plus a comment and the screenshots) with one command, so nobody has to fill them in by hand.
- **A live log for long runs.** `reporters/live-log-reporter.ts` writes one readable line per event while the run is going, so you can follow a multi-hour Regression from another terminal.
- **Safety checks before anything reaches GitHub.** `scripts/check-repo-safety.js` fails if a saved session, key, trace, run output or workbook is about to be committed. It runs in CI with the TypeScript check, the unit tests and the end-to-end run.

## Quick start

```bash
npm install
npx playwright install chromium

npm run stories                                       # list the stories and their parts
node scripts/run.js DEV --story TODO-101              # one story
node scripts/run.js DEV --story TODO-102 --part Filter
node scripts/run.js DEV --story Regression            # everything deployed in DEV
node scripts/run.js QA --story Regression             # TODO-102 is left out: not deployed in QA
npm run test:unit                                     # logic checks, no browser
npm run report                                        # Playwright HTML report
```

Step results and screenshots go to `results/<ENV>/`. The live log goes to your local app data folder under `playwright-qa-framework/logs`.

## Structure

| Path | What it is |
|---|---|
| `config/stories.json` | Stories, their parts, what each part checks and its specs |
| `config/approved-changes.json` | Where each change is deployed |
| `config/environments.json` | One URL per environment |
| `scripts/run.js`, `scripts/stories.js` | The runner and the story planner |
| `tests/support/step-log.ts`, `highlight.ts` | Step results and outlined screenshots |
| `tests/support/todo-page.ts` | Page object for the demo app |
| `data/` | Test data (CSV) |
| `tests/unit/` | Checks of the planner and the safety check |
| `reporters/live-log-reporter.ts` | Live run log |
| `.github/workflows/validate.yml` | CI |

## How I use it on the real project

- **About 230 end-to-end tests across 40+ stories**, run story by story while a story is in development and as a full Regression (about 200 tests, 4 to 5 hours unattended) before each release, in three sandboxes.
- **UI steps run as a business user**, not as an admin, so permission gaps show up in testing and not in production. API calls are read-only and only gather expected values; the tests never write data through the API.
- **Results go to the test management tool with one command**: Pass/Fail per step, the actual result and the screenshots. Each story's test cases and test cycle are created the same way.
- **AI is a tool, not the tester.** I write the test cases from the story and the clarifications with the Product Owner; I use AI to review them for gaps, to write the repetitive automation and to investigate failures. Every result is checked against the real system before it's reported.

## Not included

The client-specific parts: the Salesforce page objects and API helpers, the business HTML report, the test management upload scripts, the test data and the CI wiring to the client's environments.
