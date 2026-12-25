---
description: Opens a short animated lesson about a testing idea, using a real problem found in the user's app when there is one. Use when the user wants to learn why a bug happened or why a test failed, asks about boundary values, regression, or black-box and white-box testing, or wants to see the lessons of qa-mentor.
argument-hint: "[lesson or use case ID]"
allowed-tools:
  - Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/learn.mjs" *)
---

# Open a lesson

What the user asked for: $ARGUMENTS

Run each command alone, exactly as written, from the project root. They do not change the app.

**When the user named a use case ID or a topic that fits one lesson**, open it:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/learn.mjs" open boundary-values
```

Use a use case ID, such as `UC-002`, to explain that problem, or one of these names:

- `boundary-values`: limits, "at least", "more than", minimum, maximum, off by one
- `black-box-vs-white-box`: the two types of test, and why both are needed
- `regression`: something that worked before and is broken now

**When the request is empty or unclear**, show the list:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/learn.mjs" list
```

Present the lessons briefly. Name first the ones that explain a problem in this app. Then ask which one to open.

After opening a lesson, say in two or three short sentences that the page is open, where the file is, and whether it shows a problem from the user's app or an example. Do not retell the lesson. If the user has a question about it, answer in simple English and use their own problem as the example.

If no lesson fits the topic, say so and name the three that exist. Do not invent a lesson.
