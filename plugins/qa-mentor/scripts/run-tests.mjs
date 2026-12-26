// Runs the tests of confirmed use cases, one use case at a time, against a private copy of the app on localhost.
// Passes, flaky tests and environment problems are saved at once. Real failures wait in pending.json for a cause.
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import { dirname, join, relative } from 'node:path';
import { detect } from './detect-project.mjs';
import { affected, changes, mentions, slashes as posix, testFiles } from './lib/affected.mjs';
import { hideSecrets, inspect, testEnvironment } from './lib/environment.mjs';
import { summarize } from './lib/summary.mjs';
import { cli, DATA, fail, ignoreResults, loadPending, loadResults, loadUseCases, ROOT, sameTest, savePending, saveResults } from './lib/store.mjs';

const HELP = `Usage: node run-tests.mjs <command> [--allow NAME,NAME]
  check                Is it safe to test here, and which test tools are installed?
  run [id...]          Run the tests of these use cases, or of all confirmed ones
  ci                   Run everything, and end with an error when something failed (used by GitHub Actions)
  fast                 Run only white-box tests for the files about to be committed (used by the git hook)
  --allow NAME,NAME    Settings the user agreed to after reading the risk`;

const RUN = join(DATA, 'run');
const GUARD = new URL('./lib/guard.mjs', import.meta.url).href;
const RUNNERS = ['vitest', 'jest', 'node:test'];
const WINDOWS = process.platform === 'win32';
const hide = hideSecrets(ROOT);
// Without colours, secrets and the inner steps of the test tools.
const plain = (text) => hide(String(text ?? '').replace(/\u001b\[[0-9;]*m/g, '')
  .split('\n').filter((l) => !/^\s+at .*(node_modules|node:internal|<anonymous>)/.test(l)).join('\n')).trim();
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const blocked = new Set();
const running = new Set();

// --- Tools -------------------------------------------------------------------------------------------------

function packageFolder(name) {
  for (let dir = ROOT; ; dir = dirname(dir)) {
    const found = join(dir, 'node_modules', name);
    if (existsSync(join(found, 'package.json'))) return found;
    if (dirname(dir) === dir) return null;
  }
}

function program(name, bin = name) {
  const folder = packageFolder(name);
  if (!folder) return null;
  const { bin: bins } = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
  return join(folder, typeof bins === 'string' ? bins : bins[bin]);
}

/** An installed Chrome or Edge saves the user a browser download. */
function browser() {
  const { env } = process;
  const places = {
    chrome: [`${env.PROGRAMFILES}/Google/Chrome/Application/chrome.exe`, `${env['PROGRAMFILES(X86)']}/Google/Chrome/Application/chrome.exe`,
      `${env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`, '/Applications/Google Chrome.app', '/opt/google/chrome/chrome'],
    msedge: [`${env['PROGRAMFILES(X86)']}/Microsoft/Edge/Application/msedge.exe`, `${env.PROGRAMFILES}/Microsoft/Edge/Application/msedge.exe`,
      '/Applications/Microsoft Edge.app', '/opt/microsoft/msedge/msedge'],
  };
  return Object.keys(places).find((name) => places[name].some((p) => existsSync(p))) ?? null;
}

function tools(project) {
  return {
    runner: RUNNERS.includes(project.testRunner) ? project.testRunner : null,
    otherRunner: project.testRunner && !RUNNERS.includes(project.testRunner) ? project.testRunner : null,
    playwright: Boolean(packageFolder('@playwright/test')),
    browser: browser(),
  };
}

// --- Processes ---------------------------------------------------------------------------------------------

function environment(extra = {}) {
  // Set when this script itself runs inside a Node.js test. It would silence the tests started here.
  const { NODE_TEST_CONTEXT: _, ...shell } = process.env;
  // The app must behave as if the user started it, and it has no need for the data of the Claude session.
  for (const name of Object.keys(shell)) if (/^(CLAUDE|AI_AGENT$)/.test(name)) delete shell[name];
  // Git sets these during a commit. A test that uses git must not touch this repository.
  for (const name of Object.keys(shell)) if (/^GIT_/.test(name)) delete shell[name];
  return {
    ...shell, ...testEnvironment(ROOT), NEXT_TELEMETRY_DISABLED: '1', ...extra,
    NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --import=${GUARD}`.trim(),
  };
}

function start(command, args, options = {}) {
  // Its own process group, so everything it starts can be stopped with it.
  const child = spawn(command, args, { cwd: ROOT, detached: !WINDOWS, windowsHide: true, ...options });
  child.text = '';
  running.add(child);
  const keep = (data) => {
    child.text = (child.text + data).slice(-200_000);
    for (const [, host] of String(data).matchAll(/\[qa-mentor\] blocked (\S+)/g)) {
      // Next.js looks there for its own updates. That is not part of the app.
      if (host !== 'registry.npmjs.org') blocked.add(host);
    }
  };
  child.stdout.on('data', keep);
  child.stderr.on('data', keep);
  child.done = new Promise((resolve) => {
    child.on('error', (e) => { keep(e.message); resolve(1); });
    child.on('close', resolve);
  }).finally(() => running.delete(child));
  return child;
}

function stop(child) {
  if (child.exitCode !== null || child.pid === undefined) return;
  if (WINDOWS) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
  else try { process.kill(-child.pid, 'SIGKILL'); } catch { /* already stopped */ }
}

async function runTool(args, env, limit = 180_000) {
  const child = start(process.execPath, args, { env });
  let late = false;
  const timer = setTimeout(() => { late = true; stop(child); }, limit);
  await child.done;
  clearTimeout(timer);
  return { text: child.text, late };
}

function freePort() {
  return new Promise((resolve) => {
    const server = net.createServer().listen(0, () => { const { port } = server.address(); server.close(() => resolve(port)); });
  });
}

/** `next dev` writes these files by itself. Returns a function that puts them back as they were. */
function rememberFiles() {
  const read = (path) => (existsSync(path) ? readFileSync(path) : null);
  const files = ['AGENTS.md', 'tsconfig.json', 'next-env.d.ts'].map((f) => join(ROOT, f)).map((path) => [path, read(path)]);
  return () => {
    for (const [path, old] of files) {
      const now = read(path);
      if (old === null && now !== null) rmSync(path);
      else if (old !== null && !(now && old.equals(now))) writeFileSync(path, old);
    }
  };
}

async function startApp(project) {
  const port = await freePort();
  const url = `http://localhost:${port}`;
  let app;
  if (project.type === 'nextjs') {
    app = start(process.execPath, [program('next'), 'dev', '-p', String(port)], { env: environment({ PORT: String(port) }) });
  } else {
    const { scripts = {} } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8').replace(/^\uFEFF/, ''));
    const name = ['start', 'dev', 'serve'].find((s) => scripts[s]);
    if (!name) return { error: 'package.json has no "start" or "dev" script, so the app cannot be started.' };
    const env = environment({ PORT: String(port) });
    // On Windows npm is a .cmd file, which only a shell can start.
    app = WINDOWS ? start(`npm run ${name}`, [], { env, shell: true }) : start('npm', ['run', name], { env });
  }
  const end = Date.now() + 60_000;
  while (Date.now() < end && app.exitCode === null) {
    try {
      await fetch(url, { signal: AbortSignal.timeout(30_000), redirect: 'manual' });
      return { app, url };
    } catch { await new Promise((r) => setTimeout(r, 200)); }
  }
  const why = app.exitCode === null ? `The app did not answer on port ${port}. It must use the PORT variable.` : 'The app stopped while starting.';
  stop(app);
  await app.done;
  return { error: `${why}\n${plain(app.text).slice(-1500)}` };
}

// --- Running one test file ----------------------------------------------------------------------------------

/** Every attempt returns { count, errors: [text], screenshots: [path], context: [path] } */
function readReport(path, text, late) {
  if (late) return { problem: 'The tests took longer than 3 minutes and were stopped.' };
  if (!existsSync(path)) return { problem: plain(text).slice(-2000) || 'The test tool stopped without a report.' };
  return { report: JSON.parse(readFileSync(path, 'utf8')) };
}
const broken = (problem, late = false) => ({ count: 1, errors: [problem], names: [], late, screenshots: [], context: [] });

/** Runs the tests with one of these use case IDs. */
async function whiteBox(runner, files, ids, limit) {
  const out = join(RUN, 'white-box.json');
  rmSync(out, { force: true });
  const name = `(${ids.join('|')})(?!\\d)`;
  if (runner === 'node:test') {
    const { text, late } = await runTool(['--test', '--test-reporter=tap', `--test-name-pattern=/${name}/`, ...files], environment(), limit);
    if (late) return broken('The tests took longer than 3 minutes and were stopped.', true);
    const number = (word) => Number(text.match(new RegExp(`^# ${word} (\\d+)`, 'm'))?.[1] ?? 0);
    return { count: number('pass') + number('fail'), errors: number('fail') ? [plain(text).slice(0, 3000)] : [], names: [...text.matchAll(/^\s*not ok \d+ - (.*)$/gm)].map((m) => m[1]), screenshots: [], context: [] };
  }
  const args = runner === 'vitest'
    ? [program('vitest'), 'run', ...files, '-t', name, '--reporter=json', `--outputFile=${out}`]
    : [program('jest'), '--runTestsByPath', ...files, '-t', name, '--json', `--outputFile=${out}`];
  const { text, late } = await runTool(args, environment(), limit);
  const { report, problem } = readReport(out, text, late);
  if (problem) return broken(problem, late);
  const tests = report.testResults.flatMap((f) => f.assertionResults).filter((t) => ['passed', 'failed'].includes(t.status));
  const errors = tests.filter((t) => t.status === 'failed').map((t) => plain(`${t.fullName ?? t.title}\n${(t.failureMessages ?? []).join('\n')}`).slice(0, 1500));
  // A file that cannot be loaded has no tests, only a message.
  if (!tests.length) errors.push(...report.testResults.filter((f) => f.status === 'failed').map((f) => plain(f.message).slice(0, 1500)));
  return { count: tests.length + (tests.length ? 0 : errors.length), errors, names: tests.filter((t) => t.status === 'failed').map((t) => t.fullName ?? t.title), screenshots: [], context: [] };
}

async function blackBox(file, id, url) {
  const out = join(RUN, 'black-box.json');
  const config = join(RUN, 'playwright.config.mjs');
  rmSync(out, { force: true });
  const settings = {
    testDir: posix(ROOT), testMatch: '**/*.{test,spec}.*', outputDir: posix(join(RUN, 'output')),
    workers: 1, retries: 0, timeout: 30_000, expect: { timeout: 5_000 },
    use: {
      baseURL: url, screenshot: 'only-on-failure', actionTimeout: 10_000, channel: browser() ?? undefined,
      // The page may only talk to this computer, like the server.
      launchOptions: { args: ['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost , EXCLUDE 127.0.0.1'] },
    },
  };
  writeFileSync(config, `export default ${JSON.stringify(settings, null, 2)};\n`);
  const filter = file.split('/').map(escape).join('[\\\\/]');
  const { text, late } = await runTool([program('@playwright/test', 'playwright'), 'test', filter, '-g', `${id}(?!\\d)`, '--config', config, '--reporter=json'],
    environment({ PLAYWRIGHT_JSON_OUTPUT_NAME: out, PLAYWRIGHT_JSON_OUTPUT_FILE: out }));
  const { report, problem } = readReport(out, text, late);
  if (problem) return broken(problem);
  const specs = [];
  const walk = (suite) => { specs.push(...(suite.specs ?? [])); (suite.suites ?? []).forEach(walk); };
  report.suites.forEach(walk);
  const errors = [], screenshots = [], context = [];
  for (const spec of specs) {
    const result = spec.tests[0]?.results.at(-1);
    if (!result || ['passed', 'skipped'].includes(result.status)) continue;
    errors.push(plain(`${spec.title}\n${(result.errors ?? []).map((e) => e.message).join('\n')}`).slice(0, 1500));
    for (const a of result.attachments ?? []) {
      if (a.path && a.name === 'screenshot') screenshots.push(a.path);
      if (a.path && a.name === 'error-context') context.push(a.path);
    }
  }
  if (!specs.length) errors.push(...(report.errors ?? []).filter((e) => !/No tests found/.test(e.message)).map((e) => plain(e.message).slice(0, 1500)));
  return { count: specs.filter((s) => s.tests[0]?.results.at(-1)?.status !== 'skipped').length + (specs.length ? 0 : errors.length), errors, screenshots, context };
}

// --- Commands ----------------------------------------------------------------------------------------------

function commit() {
  const git = (...args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', windowsHide: true });
  const head = git('rev-parse', '--short', 'HEAD');
  if (head.status !== 0) return null;
  return head.stdout.trim() + (git('status', '--porcelain', '--untracked-files=no').stdout.trim() ? '+changes' : '');
}

function options(args) {
  const at = args.indexOf('--allow');
  const allowed = at < 0 ? [] : (args[at + 1] ?? '').split(',');
  return { allowed, ids: args.filter((_, i) => at < 0 || (i !== at && i !== at + 1)) };
}

function projectOrStop() {
  const project = detect(ROOT);
  if (!project.supported) fail(project.reason);
  return project;
}

function riskText(risks) {
  return `Not safe to test yet. Ask the user before going on:\n${risks.map((r) => `  ${r.name} (${r.from}) ${r.risk}`).join('\n')}
A test database can be set in .env.test, which replaces the normal settings during tests.
Only if the user clearly agrees to use a setting as it is: --allow ${risks.map((r) => r.name).join(',')}`;
}

function checkCommand(args) {
  const { allowed } = options(args);
  const t = tools(projectOrStop());
  const settings = inspect(ROOT, allowed);
  const risks = settings.filter((s) => s.risk);
  console.log(`White-box tool: ${t.runner ?? 'none'}${t.otherRunner ? ` (${t.otherRunner} is installed, but qa-mentor cannot run it yet)` : ''}`);
  console.log(`Playwright: ${t.playwright ? 'installed' : 'not installed'}`);
  console.log(`Browser: ${t.browser ?? 'no Chrome or Edge found, so Playwright needs its own browser'}`);
  console.log(`Settings checked: ${settings.map((s) => `${s.name} (${s.place})`).join(', ') || 'none that point to a database or service'}`);
  if (risks.length) fail(riskText(risks));
  console.log('Safe to test.');
}

async function runCommand(args) {
  const { allowed, ids } = options(args);
  const project = projectOrStop();
  const risks = inspect(ROOT, allowed).filter((s) => s.risk);
  if (risks.length) fail(riskText(risks));

  const { useCases } = loadUseCases();
  const chosen = ids.length ? ids.map((id) => useCases.find((u) => u.id === id) ?? fail(`There is no use case ${id}.`)) : useCases.filter((u) => u.status === 'confirmed');
  const notConfirmed = chosen.filter((u) => u.status !== 'confirmed');
  if (notConfirmed.length) fail(`Only confirmed use cases can be tested. Not confirmed: ${notConfirmed.map((u) => u.id).join(', ')}`);
  if (!chosen.length) fail('There are no confirmed use cases yet. Use the map skill first.');

  const t = tools(project);
  const files = testFiles();
  const version = commit();
  mkdirSync(RUN, { recursive: true });
  ignoreResults();

  for (const { id, title } of chosen) {
    const mine = files.filter((f) => mentions(f.text, id));
    console.log(`\n${id} ${title}`);
    if (!mine.length) console.log('  No test has this ID in its name yet.');

    const data = loadResults();
    const gone = [...data.results.filter((r) => r.result === 'failed'), ...loadPending()].filter((r) => r.useCaseId === id && !mine.some((f) => f.path === r.test));
    for (const r of gone) console.log(`  WARNING: ${r.test} failed before and is now missing. Do not delete a test to hide a failure.`);
    const results = data.results.filter((r) => r.useCaseId !== id || mine.some((f) => f.path === r.test));
    let pending = loadPending().filter((r) => r.useCaseId !== id || mine.some((f) => f.path === r.test));

    clearScreenshots(id);
    for (const { path, type } of mine) {
      const once = async () => {
        if (type === 'white-box') {
          if (!t.runner) return { problem: 'No supported white-box test tool is installed.' };
          return whiteBox(t.runner, [path], [id]);
        }
        if (!t.playwright) return { problem: 'Playwright is not installed in this project.' };
        restore = rememberFiles();
        try {
          const { app, url, error } = await startApp(project);
          if (error) return { problem: error };
          try { return await blackBox(path, id, url); } finally { stop(app); await app.done; }
        } finally { restore(); restore = null; }
      };
      const good = data.results.find((r) => r.useCaseId === id && r.test === path && r.result === 'passed');
      const before = good ? { commit: good.commit, ranAt: good.ranAt } : pending.find((r) => r.useCaseId === id && r.test === path)?.passedBefore;
      const base = { useCaseId: id, test: path, type, commit: version, ranAt: new Date().toISOString() };
      const first = await once();
      // A failure counts only when it happens again on a fresh start.
      const second = first.problem || first.errors.length ? await once() : null;
      const last = second ?? first;

      const save = (result) => {
        const at = results.findIndex((r) => sameTest(r, base));
        if (at >= 0) results.splice(at, 1);
        pending = pending.filter((r) => !sameTest(r, base));
        if (result) results.push(result);
      };
      if (last.problem) {
        save({ ...base, result: 'failed', cause: 'environment', actual: last.problem });
        console.log(`  ${type} COULD NOT RUN ${path}\n${indent(last.problem)}`);
      } else if (!last.count) {
        save(null);
        console.log(`  ${type} NO TEST RAN in ${path}. Put ${id} in the name of the test, and do not skip it.`);
      } else if (!last.errors.length && !second) {
        save({ ...base, result: 'passed' });
        console.log(`  ${type} PASSED ${path} (${last.count} tests)`);
      } else if (!last.errors.length) {
        const reason = first.problem ?? first.errors.join('\n\n');
        save({ ...base, result: 'failed', cause: 'flaky', actual: `Failed, then passed without any change. First failure: ${reason}` });
        console.log(`  ${type} FLAKY ${path}: failed, then passed without any change\n${indent(reason)}`);
      } else {
        save(null);
        pending.push({ ...base, ...(before && { passedBefore: before }), errors: last.errors, evidence: keepScreenshots(id, last.screenshots) });
        console.log(`  ${type} FAILED TWICE ${path}\n${indent(last.errors.join('\n\n'))}`);
        if (before) console.log(`    This test passed before (${before.commit ?? 'no commit'}, ${before.ranAt}), so a change since then broke it.`);
        for (const c of last.context) console.log(`    What was on the page: ${posix(relative(ROOT, c))}`);
      }
    }
    saveResults({ ...data, results });
    savePending(pending);
  }

  if (blocked.size) console.log(`\nBlocked connections to other computers: ${[...blocked].join(', ')}. Mock these services.`);
  const open = loadPending();
  if (open.length) console.log(`\nWaiting for a cause: ${open.map((p) => `${p.useCaseId} ${p.test}`).join(', ')}`);
}

/** For GitHub: a green result must mean that something was tested and nothing failed. */
async function ciCommand(args) {
  await runCommand(args);
  const { features } = summarize(loadUseCases().useCases, loadResults().results, loadPending());
  const all = features.flatMap((f) => f.useCases).filter((u) => u.state !== 'unconfirmed');
  const flaky = (u) => u.problems.length > 0 && u.problems.every((r) => r.cause === 'flaky');
  const line = (label, list) => { if (list.length) console.log(`${label}: ${list.map((u) => u.id).join(', ')}`); };
  const failed = all.filter((u) => u.problems.length && !flaky(u));
  console.log('\nResult');
  line('Passed', all.filter((u) => u.state === 'working'));
  line('FAILED', failed);
  line('Flaky (failed, then passed)', all.filter(flaky));
  line('NOT TESTED, no test has this ID', all.filter((u) => u.state === 'untested'));
  if (failed.length) fail('Some tests failed.');
  if (all.every((u) => u.state === 'untested')) fail('Nothing was tested, so this cannot count as a success.');
}

/** For the git hook. It stops a commit only for a test that really failed twice, never because of its own problems. */
async function fastCommand() {
  const end = Date.now() + 28_000;
  const say = (text) => console.log(`qa-mentor: ${text}`);
  const skip = (reason) => say(`this commit was not checked. ${reason}`);
  try {
    const project = detect(ROOT);
    if (!project.supported) return skip(project.reason);
    const risks = inspect(ROOT).filter((s) => s.risk);
    if (risks.length) return skip(`${risks.map((r) => `${r.name} ${r.risk}`).join('; ')}. A test value can be set in .env.test.`);
    const { runner } = tools(project);
    if (!runner) return skip('No supported white-box test tool is installed.');

    const { useCases } = loadUseCases();
    const chosen = [...affected(changes({ staged: true }), useCases).chosen.keys()].filter((u) => u.status === 'confirmed').map((u) => u.id);
    const files = testFiles().filter((f) => f.type === 'white-box' && chosen.some((id) => mentions(f.text, id)));
    const ids = chosen.filter((id) => files.some((f) => mentions(f.text, id)));
    if (!ids.length) return say('no fast tests for this change.');

    mkdirSync(RUN, { recursive: true });
    const once = () => whiteBox(runner, files.map((f) => f.path), ids, Math.max(1000, end - Date.now()));
    const first = await once();
    const last = first.errors.length && !first.late ? await once() : first;
    if (last.late) return skip('The tests took longer than 30 seconds.');
    if (!last.errors.length) return say(first.errors.length ? `${ids.join(', ')} failed, then passed without any change (flaky).` : `${ids.join(', ')} passed.`);

    // A bug that is already on the list must not stop every later commit. But when it is new since the last commit, this commit would add it.
    // Git keeps whole seconds only.
    const lastCommit = 999 + Date.parse(spawnSync('git', ['log', '-1', '--format=%cI'], { cwd: ROOT, encoding: 'utf8', windowsHide: true }).stdout.trim()) || 0;
    const open = [...loadResults().results.filter((r) => r.cause === 'app-bug'), ...loadPending()]
      .filter((r) => r.type === 'white-box' && !((r.lesson === 'regression' || r.passedBefore) && Date.parse(r.ranAt) > lastCommit));
    const known = (name) => open.some((r) => mentions(name, r.useCaseId));
    const names = last.names.filter((n) => ids.some((id) => mentions(n, id)));
    if (names.length && names.every(known)) return say(`known problem, still there: ${[...new Set(names)].join('; ')}`);
    say(`commit stopped, because these tests failed twice:\n${indent(last.errors.join('\n\n'))}\n\nUse /qa-mentor:check to find the cause. To commit anyway: git commit --no-verify`);
    process.exitCode = 1;
  } catch (e) { skip(hide(e.message)); }
}

const indent = (text) => text.split('\n').map((l) => `    ${l}`).join('\n');

const SCREENSHOTS = join(DATA, 'screenshots');
const screenshotsOf = (id) => (existsSync(SCREENSHOTS) ? readdirSync(SCREENSHOTS) : []).filter((f) => new RegExp(`^${id}(-\\d+)?\\.png$`, 'i').test(f));

function clearScreenshots(id) {
  for (const f of screenshotsOf(id)) rmSync(join(SCREENSHOTS, f));
}

/** Several test files can fail for one use case, so numbers go on after the pictures already there. */
function keepScreenshots(id, paths) {
  mkdirSync(SCREENSHOTS, { recursive: true });
  return paths.map((path) => {
    const taken = screenshotsOf(id).length;
    const file = `${id.toLowerCase()}${taken ? `-${taken + 1}` : ''}.png`;
    copyFileSync(path, join(SCREENSHOTS, file));
    return `screenshots/${file}`;
  });
}

// When the user stops the run, nothing may keep running and no file may stay changed.
let restore = null;
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => { running.forEach(stop); restore?.(); process.exit(130); });
}

await cli({ check: checkCommand, run: runCommand, ci: ciCommand, fast: fastCommand }, HELP);
