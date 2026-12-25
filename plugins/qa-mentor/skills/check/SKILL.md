---
description: Tests only the use cases that a code change can break, using the git diff, and proposes use cases for new behaviour. Also turns the optional git hook and GitHub Actions checks on or off. Use after changing code, before a commit or pull request, or when the user asks whether a change broke something in a Next.js or Node.js app.
argument-hint: "[branch or commit to compare with | hook on|off | actions on|off]"
allowed-tools:
  - Read
  - Glob
  - Grep
  - Write(.qa-mentor/draft.json)
  - Edit(.qa-mentor/draft.json)
  - Bash(git diff *)
  - Bash(git log *)
  - Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/detect-project.mjs")
  - Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/affected.mjs" show *)
  - Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/usecases.mjs" list *)
  - Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/usecases.mjs" add)
  - Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/run-tests.mjs" *)
  - Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/results.mjs" *)
  - Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/automate.mjs" status)
---

# Check a change

What the user asked for: $ARGUMENTS

If this is about the git hook or GitHub Actions, go straight to "Automatic checks" at the end. If it names a branch or commit, compare with that. When empty, check the current changes.

Before you start, read `${CLAUDE_PLUGIN_ROOT}/skills/test/SKILL.md`. Its rules and its instructions for writing, running and judging tests also apply here. The most important ones: do not change the app's code, never weaken, skip or delete a test to make it pass, and never open `.env` files.

Run each command alone, exactly as written, from the project root.

## 1. Find what the change can break

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/detect-project.mjs"
```

If `supported` is false, tell the user the reason and stop.

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/affected.mjs" show
```

Add `--since <branch or commit>` when the user named one. If there are no use cases, tell the user to run `/qa-mentor:map` first and stop.

The script follows imports, API addresses and layouts, and chooses more use cases when it is not sure. Then read the change yourself with `git diff` and the changed files. Add a use case that the script missed, for example one that uses the same data. Never remove one that the script chose.

## 2. Test

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/run-tests.mjs" check
```

Handle unsafe settings and missing tools as the test skill says. Write tests for affected use cases that have none yet. Then run only the affected ones:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/run-tests.mjs" run UC-001 UC-002
```

Find the cause of each failure and save it, as the test skill says. For this skill also:

- When the output says **"This test passed before"**, the change probably broke it. Find the changed lines that did it, name them in `suggestedFix`, and use the lesson `regression`.
- The change may be on purpose, so that the confirmed use case is out of date. Do not decide this yourself and do not change the test. Report the difference and ask the user which one is right. If the use case is out of date, they can correct it with `/qa-mentor:map`.

## 3. Propose new use cases

Look in the change for behaviour that no use case describes: a new page, route, rule, limit, message or state. Start with the files that no use case names. A change without new behaviour, such as a rename, needs none.

Write each one to `.qa-mentor/draft.json` as a list with the fields `feature`, `title`, `actor`, `preconditions`, `steps`, `expected`, `priority` (`high`, `medium` or `low`) and `files`. Use an existing feature name when it fits. Code shows what the app does, not what it should do: when something looks wrong, add a `question`.

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/usecases.mjs" add
```

They stay unconfirmed and are not tested until the user confirms them.

## 4. Report

Briefly, in this order:

1. What was compared, and which use cases were tested and why.
2. What the change broke, most serious first: expected, actual, how to see it, the changed lines, and the suggested fix. Keep problems that were there before the change apart from these.
3. New use cases to confirm. Show title and expected result, and say that `/qa-mentor:map` confirms them.
4. What was not tested: skipped use cases, and all the others that the change does not seem to touch. Say that this is a check of the change, not of the whole app. `/qa-mentor:test` tests everything.

Offer to fix a problem, but do not start before the user asks.

If this check ran tests, use the status command below. If both automatic checks are off, end with one sentence that says they exist: `/qa-mentor:check hook on` and `/qa-mentor:check actions on`. Never turn them on because of this offer alone.

## Automatic checks

Both are off until the user agrees. Neither uses AI.

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/automate.mjs" status
```

| | Git hook | GitHub Actions |
|---|---|---|
| When | before each commit | after each push |
| What | white-box tests of the use cases that the commit can break, 30 seconds at most | all tests of all confirmed use cases |
| On failure | stops the commit; `git commit --no-verify` skips it | the run on GitHub is red |

- **To turn one on:** tell the user what it does and which files the status output says will change, and ask. Go on only after a clear yes in this conversation. A request such as "hook on" is the start of this question, not the answer to it.
- **For the hook, also say:** it tests the files as they are on disk, also parts that are not staged. Known problems do not stop a commit, but something that worked at the last commit and is broken now does. When it cannot run, it lets the commit through and says so.
- **For GitHub Actions, also say:** the user must commit and push the files, runs may use the minutes of their GitHub plan, and known problems keep it red until they are fixed.
- **To turn one off:** the request is enough.

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/automate.mjs" hook on
```

Use `hook on`, `hook off`, `actions on` or `actions off`. If the script refuses, show its reason and do not change hook or workflow files by hand. Do not commit or push for the user.
