// Turns the optional git hook and the optional GitHub Actions file on and off. Both are off until the user agrees.
import { accessSync, chmodSync, constants, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gitFolders, slashes } from './lib/affected.mjs';
import { cli, DATA, fail, ignoreResults, ROOT, USE_CASES } from './lib/store.mjs';

const HELP = `Usage: node automate.mjs <command>
  status               Show what is on, and which files would change
  hook on|off          Fast white-box tests before each commit
  actions on|off       All tests on GitHub after each push`;

const SCRIPTS = dirname(fileURLToPath(import.meta.url));
// A plugin update moves the plugin, and GitHub does not have it, so the project gets its own copy of these.
const RUNNER = ['run-tests.mjs', 'detect-project.mjs', ...['affected', 'environment', 'guard', 'store', 'summary', 'validators'].map((f) => `lib/${f}.mjs`)];
const COPY = join(DATA, 'runner');
const START = '# >>> qa-mentor >>>';
const END = '# <<< qa-mentor <<<';
const MARK = '# Made by qa-mentor.';
const { top, prefix, git } = gitFolders();
const show = (file) => slashes(relative(ROOT, file)) || '.';
const read = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : null);

// --- Git hook ------------------------------------------------------------------------------------------------

/** Where git looks for the hook of this repository, also with Husky, a worktree or a custom folder. */
function hookFile() {
  let folder = resolve(ROOT, git('rev-parse', '--git-path', 'hooks').trim());
  // Husky keeps its own files in .husky/_ and the user's hooks one folder up.
  if (basename(folder) === '_' && basename(dirname(folder)) === '.husky') folder = dirname(folder);
  return join(folder, 'pre-commit');
}
const inside = (file, folder) => { const r = relative(folder, file); return !r.startsWith('..') && !isAbsolute(r); };

const HOOK = `${START}
# Fast tests for the files in this commit. Skip once: git commit --no-verify
if ! command -v node >/dev/null 2>&1 || [ ! -f "${prefix}.qa-mentor/runner/run-tests.mjs" ]; then
  echo "qa-mentor: this commit was not checked, because Node.js or .qa-mentor/runner was not found."
else
  (${prefix ? `
    case "$GIT_INDEX_FILE" in ""|/*|?:*) ;; *) export GIT_INDEX_FILE="$PWD/$GIT_INDEX_FILE" ;; esac
    cd "${prefix}" &&` : ''} node .qa-mentor/runner/run-tests.mjs fast ) || exit 1
fi
${END}
`;
const BLOCK = new RegExp(`${START}\\n[^]*?${END}\\n`);

/** Why the hook cannot be added safely, or null. */
function hookProblem(file) {
  const common = resolve(ROOT, git('rev-parse', '--git-common-dir').trim());
  if (!inside(file, top) && !inside(file, common)) return 'Your git hooks are in a folder that other projects use too.';
  if (/["$`\\]/.test(prefix)) return 'The path of this folder has characters that are not safe in a hook.';
  const text = read(file);
  if (text === null || BLOCK.test(text)) return null;
  if (/lefthook|pre-commit\.com|simple-git-hooks/i.test(text)) return 'Your pre-commit hook is written by another tool, which would remove changes to it.';
  const first = text.split('\n')[0];
  if (first.startsWith('#!') && !/\b(sh|bash|dash|zsh|ksh)\b/.test(first)) return 'Your pre-commit hook is not a shell script.';
  if (text.includes('\r\n')) return 'Your pre-commit hook has Windows line endings, which can break shell scripts.';
  if (process.platform !== 'win32' && !basename(dirname(file)).startsWith('.husky')) {
    try { accessSync(file, constants.X_OK); } catch { return 'Your pre-commit hook is turned off (not executable).'; }
  }
  return null;
}

function hook([state]) {
  const file = hookFile();
  const text = read(file);
  if (state === 'on') {
    const problem = hookProblem(file);
    if (problem) fail(`${problem} Nothing was changed.\nTo use the check, add this command to your own hook setup: node .qa-mentor/runner/run-tests.mjs fast\nIt needs the folder .qa-mentor/runner, which "actions on" creates.`);
    copyRunner();
    // Hooks in the project are shared through git, so their runner must be shared too.
    const shared = inside(file, top) && !inside(file, resolve(ROOT, git('rev-parse', '--git-common-dir').trim()));
    if (shared) shareRunner();
    mkdirSync(dirname(file), { recursive: true });
    if (text === null) { writeFileSync(file, `#!/bin/sh\n${HOOK}`); chmodSync(file, 0o755); }
    else if (BLOCK.test(text)) writeFileSync(file, text.replace(BLOCK, () => HOOK));
    else {
      // First in the file, because other hooks may end early with "exec" or "exit".
      const [, first, rest] = /^(#!.*\n)?([^]*)$/.exec(text);
      writeFileSync(file, `${first ?? ''}${HOOK}${rest}`);
    }
    console.log(`The hook is on: ${show(file)}${text !== null && !BLOCK.test(text) ? ' (your own hook is still there and runs after it)' : ''}`);
    if (shared) console.log('This hook is part of the project. Commit it together with .qa-mentor/runner and .gitignore.');
  } else if (state === 'off') {
    if (!text || !BLOCK.test(text)) { console.log('The hook is already off.'); return; }
    const rest = text.replace(BLOCK, '');
    if (rest.trim() === '#!/bin/sh') rmSync(file); else writeFileSync(file, rest);
    console.log('The hook is off.');
    cleanUp();
  } else fail(HELP);
}

// --- GitHub Actions ------------------------------------------------------------------------------------------

const WORKFLOW = join(top, '.github', 'workflows', 'qa-mentor.yml');

function installSteps() {
  const find = (...names) => {
    for (let dir = ROOT; ; dir = dirname(dir)) {
      const name = names.find((n) => existsSync(join(dir, n)));
      if (name) return { name, folder: slashes(relative(top, dir)) || '.' };
      if (resolve(dir) === resolve(top) || dirname(dir) === dir) return { folder: prefix.replace(/\/$/, '') || '.' };
    }
  };
  const { name, folder } = find('package-lock.json', 'npm-shrinkwrap.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lock', 'bun.lockb');
  const commands = {
    'package-lock.json': 'npm ci',
    'npm-shrinkwrap.json': 'npm ci',
    'pnpm-lock.yaml': 'corepack enable && pnpm install --frozen-lockfile',
    'yarn.lock': `corepack enable && yarn install ${existsSync(join(top, folder, '.yarnrc.yml')) ? '--immutable' : '--frozen-lockfile'}`,
    'bun.lock': 'bun install --frozen-lockfile',
    'bun.lockb': 'bun install --frozen-lockfile',
  };
  return `${name?.startsWith('bun') ? '      - uses: oven-sh/setup-bun@v2\n' : ''}      - run: ${commands[name] ?? 'npm install'}
        working-directory: ${JSON.stringify(folder)}`;
}

function workflow() {
  const node = ['.nvmrc', '.node-version'].find((f) => existsSync(join(ROOT, f)));
  const here = prefix.replace(/\/$/, '') || '.';
  return `${MARK} Runs the tests of all confirmed use cases after each push.
# To remove it, use /qa-mentor:check actions off
name: qa-mentor
on: push
permissions:
  contents: read
jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      - uses: actions/setup-node@v7
        with:
          ${node ? `node-version-file: ${JSON.stringify(`${prefix}${node}`)}` : 'node-version: 24'}
${installSteps()}
      # If your app needs settings to start, add an "env:" with test values to this step. Never use production values.
      - run: node .qa-mentor/runner/run-tests.mjs ci
        working-directory: ${JSON.stringify(here)}
      - uses: actions/upload-artifact@v7
        if: failure()
        with:
          name: qa-mentor-screenshots
          path: ${JSON.stringify(`${prefix}.qa-mentor/screenshots`)}
          include-hidden-files: true
          if-no-files-found: ignore
          retention-days: 7
`;
}

function actions([state]) {
  const text = read(WORKFLOW);
  const ours = text?.replaceAll('\r\n', '\n').startsWith(MARK);
  if (text !== null && !ours) fail(`${show(WORKFLOW)} already exists and was not made by qa-mentor. Nothing was changed.`);
  if (state === 'on') {
    copyRunner();
    shareRunner();
    mkdirSync(dirname(WORKFLOW), { recursive: true });
    writeFileSync(WORKFLOW, workflow());
    console.log(`GitHub Actions is on: ${show(WORKFLOW)}\nIt starts working after you commit and push this file, .gitignore, .qa-mentor/usecases.json, .qa-mentor/runner and your tests.`);
  } else if (state === 'off') {
    if (text === null) { console.log('GitHub Actions is already off.'); return; }
    rmSync(WORKFLOW);
    for (const dir of [dirname(WORKFLOW), dirname(dirname(WORKFLOW))]) if (!readdirSync(dir).length) rmdirSync(dir);
    console.log('GitHub Actions is off. Commit and push this change to stop it on GitHub.');
    cleanUp();
  } else fail(HELP);
}

// --- The copy of the runner ----------------------------------------------------------------------------------

function copyRunner() {
  if (!existsSync(USE_CASES)) fail('There are no use cases yet. Use the map skill first.');
  rmSync(COPY, { recursive: true, force: true });
  for (const f of RUNNER) cpSync(join(SCRIPTS, f), join(COPY, f));
  writeFileSync(join(COPY, 'README.md'), 'This copy of the qa-mentor test runner is used by the git hook and GitHub Actions. Do not edit it: turning them on again replaces it.\n');
  ignoreResults();
}

const RUNNER_IN = '!.qa-mentor/runner/';
const IGNORE = join(ROOT, '.gitignore');

function shareRunner() {
  const text = read(IGNORE);
  if (!text.includes(RUNNER_IN)) writeFileSync(IGNORE, text.replace(/^!\.qa-mentor\/usecases\.json(\r?\n|$)/m, (line, end) => `!.qa-mentor/usecases.json${end || '\n'}${RUNNER_IN}${end || '\n'}`));
}
/** The runner goes away when nothing uses it any more. */
function cleanUp() {
  if (existsSync(WORKFLOW) || BLOCK.test(read(hookFile()) ?? '')) return;
  rmSync(COPY, { recursive: true, force: true });
  const text = read(IGNORE);
  if (text?.includes(RUNNER_IN)) writeFileSync(IGNORE, text.replace(/^!\.qa-mentor\/runner\/\r?\n/m, ''));
  console.log('The copy of the test runner was removed too.');
}

function status() {
  const file = hookFile();
  const text = read(file);
  const on = BLOCK.test(text ?? '');
  const problem = hookProblem(file);
  console.log(`Git hook: ${on ? 'ON' : 'off'}`);
  if (!on) console.log(problem ? `  Cannot be added: ${problem}` : `  Would ${text === null ? 'create' : 'add a few lines to your existing'} ${show(file)}`);
  const other = read(WORKFLOW);
  console.log(`GitHub Actions: ${other?.startsWith(MARK) ? 'ON' : 'off'}`);
  if (other === null) console.log(`  Would create ${show(WORKFLOW)}`);
  if (!on || other === null) console.log('  Both also put a copy of the test runner in .qa-mentor/runner');
  const old = existsSync(COPY) && RUNNER.some((f) => read(join(COPY, f)) !== read(join(SCRIPTS, f)));
  if (old) console.log('The copy of the test runner is not up to date. Turn the hook or GitHub Actions on again to update it.');
}

await cli({ status, hook, actions }, HELP);
