---
description: Creates and opens a local web page that shows which features work, which are broken and what is not tested, with steps and screenshots for each problem. Use when the user wants to see the test results, the dashboard, or an overview of the problems found by qa-mentor.
allowed-tools:
  - Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/dashboard.mjs" *)
---

# Show the results

Run this from the project root, exactly as written:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/dashboard.mjs" open
```

- If there are no use cases yet, tell the user to start with `/qa-mentor:map`, and stop.
- If it reports that a file is not valid, show the message. Do not edit `.qa-mentor/results.json` by hand.

The page is made from the saved results. This does not run any test and does not change the app.

Then tell the user in two or three short sentences: that the page is open, where the file is, and what to look at first. Everything you need is in the output of the command, so do not read other files. Do not repeat the whole page. If nothing was tested yet, say that `/qa-mentor:test` fills the page.

The file works offline. It can show data from the app in screenshots, so the user should look at it before sharing it.
