// Turns the lesson texts, the drawing and one problem of the user into a page. Everything is in one file and works offline.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { html, raw } from './html.mjs';

const FOLDER = new URL('../../lessons/', import.meta.url);
const read = (path) => readFileSync(new URL(path, FOLDER), 'utf8').replaceAll('\r\n', '\n');
// A new language is a new folder with the same files as "en".
const LANGUAGE = 'en';

export const LESSONS = ['boundary-values', 'black-box-vs-white-box', 'regression'];
export const loadLesson = (id) => JSON.parse(read(`${LANGUAGE}/${id}.json`));
export const pageName = (id, problem) => `${id}${problem ? `-${problem.useCaseId.toLowerCase()}${problem.number > 1 ? `-${problem.number}` : ''}` : ''}.html`;

const OK = raw('<circle class="good" r="20"/><path class="cut" d="M-9 1l6 6 12-13"/>');
const NO = raw('<path class="bad" d="M-8.3-20H8.3L20-8.3V8.3L8.3 20H-8.3L-20 8.3V-8.3z"/><path class="cut" d="M-7-7L7 7M7-7L-7 7"/>');
const PARTS = html`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<g id="ok">${OK}</g><g id="no">${NO}</g>
<g id="probe"><path d="M0 0L-24-34a28 28 0 1 1 48 0z" fill="var(--probe)" stroke="var(--ink)" stroke-width="5" stroke-linejoin="round"/><circle cy="-48" r="9" fill="#16243d"/></g>
<g id="hand"><path d="M0 0c-8 0-12 6-12 13v52l-12-11c-8-7-20 3-13 12l28 40c6 9 12 12 22 12h26c16 0 25-10 27-25l5-36c1-9-6-14-14-14l-45-5V13C12 6 8 0 0 0z" fill="var(--probe)" stroke="var(--ink)" stroke-width="5" stroke-linejoin="round"/></g>
</defs></svg>`;
const mark = (part) => html`<svg viewBox="-24 -24 48 48" aria-hidden="true">${part}</svg>`;

/** problem: { useCaseId, title, expected, actual, fix, tests } or null for the built-in example. */
export function renderLesson(id, problem, dashboard) {
  const lesson = loadLesson(id);
  const ui = JSON.parse(read(`${LANGUAGE}/ui.json`));
  const scene = raw(read(`scenes/${id}.svg`).replace(/\{\{(\w+)\}\}/g, (_, name) => html`${lesson.labels[name]}`.toString()));
  const script = read('lesson.js');
  const bug = problem ?? lesson.example;
  const { question } = lesson;

  return html`<!DOCTYPE html>
<html lang="${LANGUAGE}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${createHash('sha256').update(script).digest('base64')}'">
<title>${lesson.title}</title>
<style>${raw(read('lesson.css'))}</style>
</head>
<body>
${PARTS}
<main class="lesson" data-step="1">
<div class="top"><h1>${lesson.title}</h1>${dashboard && html`<a href="${dashboard}">${ui.dashboard}</a>`}</div>
<div class="stage">
${scene}
<div class="bug"><div>
  <p class="from">${problem ? html`${ui.yours} <code>${problem.useCaseId}</code>` : ui.example}</p>
  <h3>${bug.title}</h3>
  <dl>
    <div><dt>${mark(OK)} ${ui.expected}</dt><dd>${bug.expected}</dd></div>
    <div><dt>${mark(NO)} ${ui.actual}</dt><dd>${bug.actual}</dd></div>
    <div><dt>${ui.fix}</dt><dd>${bug.fix}</dd></div>
  </dl>
</div></div>
</div>
<div class="words">
<div aria-live="polite">
${lesson.steps.map((s, i) => html`<section class="panel"><h2>${s.title}</h2>${s.text && html`<p>${s.text}</p>`}
${i === 3 && !problem && html`<p class="soft">${ui.noMatch}</p>`}
${i === 4 && problem && html`<p class="soft">${ui.foundBy} ${problem.tests.map((t, n) => html`${n > 0 && ', '}<code>${t}</code>`)}</p>`}
${i === 5 && html`<p>${question.text}</p><ul class="answers">${question.options.map((o) => html`<li><button type="button" aria-pressed="false"${o.correct && raw(' data-correct="yes"')}>${o.text}</button><p class="reply" hidden>${mark(o.correct ? OK : NO)}<span><strong>${o.correct ? ui.right : ui.wrong}</strong> ${o.reply}</span></p></li>`)}</ul>`}
</section>`)}
</div>
<div class="controls">
  <div class="dots" aria-hidden="true">${lesson.steps.map(() => raw('<i></i>'))}</div>
  <p class="count soft" data-text="${ui.step}"></p>
  <div><button type="button" class="back">${ui.back}</button><button type="button" class="next" data-next="${ui.next}" data-again="${ui.again}">${ui.next}</button></div>
  <p class="keys soft">${ui.keys}</p>
</div>
</div>
</main>
<script>${raw(script)}</script>
</body>
</html>
`.toString();
}

/** The user's problems that belong to a lesson, in the form the page needs. */
export const lessonProblem = (p) => ({ useCaseId: p.useCaseId, number: p.number, title: p.useCase.title, expected: p.expected, actual: p.actual, fix: p.suggestedFix, tests: p.tests });

/** Writes the page and returns its path. */
export function writeLesson(folder, id, problem, dashboard) {
  mkdirSync(folder, { recursive: true });
  const file = join(folder, pageName(id, problem));
  writeFileSync(file, renderLesson(id, problem, dashboard));
  return file;
}
