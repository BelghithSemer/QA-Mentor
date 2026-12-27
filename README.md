# QA Mentor

A Claude Code plugin that tests whether the features of your app really work, shows what is broken on one page, and teaches you the testing idea behind each failure.

It is for developers who build fast, often with AI, and have little experience with testing.

![The dashboard with a problem, and the lesson that explains it](docs/demo.gif)

## Install

In Claude Code:

    /plugin marketplace add BelghithSemer/QA-Mentor
    /plugin install qa-mentor@qa-mentor

You need Claude Code, Node.js 20.12 or newer, git, and Chrome or Edge.

## Use

Open your project and run these one by one:

| Command | What it does |
| --- | --- |
| `/qa-mentor:map` | Reads your code, lists the use cases, and opens a page where you confirm, edit or reject each one. `/qa-mentor:map review` opens only the page |
| `/qa-mentor:test` | Writes and runs tests for the use cases you confirmed |
| `/qa-mentor:dashboard` | Shows what works, what is broken and what is not tested |
| `/qa-mentor:learn` | Opens a short animated lesson, with a bug from your own app when there is one |
| `/qa-mentor:check` | After a change, tests only what the change can break. Can also add a git hook and GitHub Actions |

**You decide what is correct.** The plugin never takes the code as proof of what the app should do. That is why it asks you first.

## What it tests

First: main user flows, business rules, input validation, correct data and error handling. Then: features that worked before, empty and loading states, and who may do what.

- **Black-box tests** use the app in a browser like a user (Playwright).
- **White-box tests** check the code behind a feature (Vitest, or the test tool you already have).

Every failure is run twice and gets a cause: a bug in the app, a wrong test, a problem with the environment, or a test that is not stable. Only bugs in the app are shown as problems.

## What it does to your project

- It does not change your app's code. It suggests a fix, and applies it only when you ask.
- It adds test files, a `.qa-mentor/` folder and lines in `.gitignore`. Keep `.qa-mentor/usecases.json` in git.
- It asks before it installs Vitest, Playwright, the git hook or GitHub Actions.
- It tests a private copy on localhost. When your settings point to a remote database or a real service, it stops and asks.
- It does not show or save the values in your `.env` files.

## Limits

- It supports Next.js and Node.js, in JavaScript or TypeScript. Nothing else yet.
- It tests only the use cases you confirmed. "Working" means that those use cases passed, not that the app has no bugs.
- It is not a security scanner, and it does not test speed, design or accessibility.
- Claude writes the tests, so two runs can give different results. It can miss a bug or report one that is not there. Read the evidence before you change your code.
- It uses your Claude plan or API credit. A large app costs more.
- Apps that need outside services to start may need a test setup first.
- The GitHub Actions file was tested command by command on a computer, not on GitHub itself.
- There are three lessons in the plugin, in English. The website, with a longer course about testing, is in [`website/`](website/README.md).

## Benchmark

`examples/buggy-shop` is a small shop with 20 bugs planted on purpose. We run the plugin on it 3 times, and 3 times on the same shop without the bugs, to count false alarms.

<!-- results -->
Results of 25 December 2026, with Claude Opus 5.5:

| | Shop with 20 bugs | Same shop without the bugs |
| --- | --- | --- |
| Runs | 3 | 3 |
| Bugs found | 20, 20 and 20 | - |
| False alarms | 0, 0 and 0 | 0, 0 and 0 |
| Time | 16 to 29 minutes | 10 to 15 minutes |
| Cost at API prices | $2.28 to $3.95 | $1.57 to $2.98 |

One clean run took 55 minutes, because the computer was asleep for 44 of them. The table leaves that time out. See [all six runs](evals/RESULTS.md).

**Do not expect 100% in your own app.** This test is easier than real life, for the reasons below.
<!-- /results -->

How to read these numbers:

- **The use cases are written and confirmed in advance.** The benchmark measures `/qa-mentor:test`. It does not measure how well `/qa-mentor:map` finds use cases, and on your own app that step matters a lot.
- The same author wrote the bugs, the use cases and the plugin. Each bug breaks one confirmed use case, so the bugs are easier to find than unknown bugs in a real app.
- The shop is small and keeps its data in memory.
- Every saved run is published in `evals/results`, also the bad ones.

`npm run prove` starts both versions of the shop and shows, without Claude, that every bug is real and that the version without bugs works.

## Develop

    npm install
    npm test                              tests of the scripts
    npm run validate                      checks the plugin files
    npm run prove                         checks the answer key, needs Chrome
    npm run benchmark -- --max-usd 30     calls Claude and costs money

To try your own changes: `claude --plugin-dir plugins/qa-mentor`.

## Licence

[MIT](LICENSE)
