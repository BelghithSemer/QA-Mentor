// Writes .qa-mentor/dashboard.html from the saved results and opens it in the browser.
import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, resolve, sep } from 'node:path';
import { hideSecrets } from './lib/environment.mjs';
import { lessonProblem, LESSONS, loadLesson, writeLesson } from './lib/lesson.mjs';
import { openPage } from './lib/open.mjs';
import { problemsOf, renderPage } from './lib/page.mjs';
import { clean, cli, DATA, fail, ignoreResults, loadPending, loadResults, loadUseCases, ROOT, USE_CASES } from './lib/store.mjs';
import { summarize } from './lib/summary.mjs';

const HELP = `Usage: node dashboard.mjs <command>
  open                 Create the dashboard and open it in the browser
  build                Only create the file`;

const PLUGIN = new URL('../', import.meta.url);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

/** The picture itself goes into the page, so the dashboard stays one file. Only our own screenshots are read. */
function image(path) {
  const folder = join(DATA, 'screenshots') + sep;
  const file = resolve(DATA, path);
  if (!file.startsWith(folder) || !existsSync(file)) return null;
  const bytes = readFileSync(file);
  return bytes.subarray(0, 4).equals(PNG) ? `data:image/png;base64,${bytes.toString('base64')}` : null;
}

function projectName() {
  try { return JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8').replace(/^\uFEFF/, '')).name || basename(ROOT); }
  catch { return basename(ROOT); }
}

function build() {
  if (!existsSync(USE_CASES)) fail('There are no use cases yet. Use the map skill first.');
  const hide = hideSecrets(ROOT);
  const { useCases } = clean(loadUseCases(), hide);
  const { results } = clean(loadResults(), hide);
  const pending = clean(loadPending(), hide);

  const runs = [...results, ...pending].sort((a, b) => a.ranAt.localeCompare(b.ranAt));
  const last = runs.at(-1);
  const changed = new Set(useCases.filter((u) => {
    const oldest = runs.find((r) => r.useCaseId === u.id);
    return oldest && u.files.some((f) => existsSync(join(ROOT, f)) && statSync(join(ROOT, f)).mtimeMs > Date.parse(oldest.ranAt));
  }).map((u) => u.id));

  const summary = summarize(useCases, results, pending);
  const file = join(DATA, 'dashboard.html');
  ignoreResults();
  writeFileSync(file, renderPage({
    name: projectName(),
    testedAt: last && new Date(last.ranAt).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' }),
    commit: last?.commit?.replace('+changes', ' with changes that are not committed'),
    useCases, results, changed,
    summary,
    lessons: Object.fromEntries(LESSONS.map((id) => [id, loadLesson(id)])),
    css: readFileSync(new URL('dashboard/style.css', PLUGIN), 'utf8'),
  }, image));
  const problems = problemsOf(useCases, results);
  rmSync(join(DATA, 'lessons'), { recursive: true, force: true });
  for (const p of problems) writeLesson(join(DATA, 'lessons'), p.lesson, lessonProblem(p), '../dashboard.html');

  // Enough for a short answer in the chat, so nobody has to read the result files again.
  const { working, broken, unclear, untested } = summary.counts;
  console.log(`Dashboard: ${file}\nFeatures: ${working} working, ${broken} broken, ${unclear} not sure, ${untested} not fully tested`);
  if (problems.length) console.log('Problems, most serious first:\n' + problems.map((p) => `  ${p.useCaseId} (${p.severity}) ${p.useCase.title}`).join('\n'));
  return file;
}

await cli({ open: () => openPage(build()), build }, HELP);
