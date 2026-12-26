// Shows the lessons, with the user's own problems in them when there are any.
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { hideSecrets } from './lib/environment.mjs';
import { lessonProblem, LESSONS, loadLesson, writeLesson } from './lib/lesson.mjs';
import { openPage } from './lib/open.mjs';
import { problemsOf } from './lib/page.mjs';
import { clean, cli, DATA, fail, ignoreResults, loadResults, loadUseCases, ROOT } from './lib/store.mjs';

const HELP = `Usage: node learn.mjs <command>
  list                          Show the lessons and the problems they explain
  open <lesson or use case ID>  Create the page of a lesson and open it in the browser
  build <lesson or use case ID> Only create the page`;

const problems = () => {
  const hide = hideSecrets(ROOT);
  return problemsOf(clean(loadUseCases(), hide).useCases, clean(loadResults(), hide).results);
};

function list() {
  const all = problems();
  for (const id of LESSONS) {
    const { title, short } = loadLesson(id);
    console.log(`\n${id}: ${title}\n  ${short}`);
    const mine = all.filter((p) => p.lesson === id);
    console.log(mine.length ? `  In this app:\n${mine.map((p) => `    ${p.useCaseId} ${p.useCase.title}`).join('\n')}` : '  In this app: no problem of this kind, so it shows an example');
  }
}

function build([name, ...rest]) {
  if (!name || rest.length) fail(HELP);
  const all = problems();
  const isUseCase = /^UC-\d+$/i.test(name);
  const problem = all.find((p) => (isUseCase ? p.useCaseId === name.toUpperCase() : p.lesson === name));
  if (isUseCase && !problem) fail(`${name.toUpperCase()} has no known problem. Lessons: ${LESSONS.join(', ')}`);
  const id = isUseCase ? problem.lesson : name;
  if (!LESSONS.includes(id)) fail(`There is no lesson "${name}". Lessons: ${LESSONS.join(', ')}`);

  // A project that does not use qa-mentor yet stays untouched.
  const used = existsSync(DATA);
  if (used) ignoreResults();
  const folder = used ? join(DATA, 'lessons') : join(tmpdir(), 'qa-mentor-lessons');
  const dashboard = used && existsSync(join(DATA, 'dashboard.html')) ? '../dashboard.html' : null;
  const file = writeLesson(folder, id, problem && lessonProblem(problem), dashboard);
  console.log(`Lesson: ${loadLesson(id).title}\nPage: ${file}\nShows: ${problem ? `${problem.useCaseId} ${problem.useCase.title}, from this app\n  Expected: ${problem.expected}\n  Actual: ${problem.actual}\n  Suggested fix: ${problem.suggestedFix}` : 'an example, because this app has no known problem of this kind'}`);
  return file;
}

await cli({ list, build, open: (args) => openPage(build(args)) }, HELP);
