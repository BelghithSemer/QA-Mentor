// Turns the saved results into one HTML page. The page has no scripts and loads nothing from the internet.

import { html, raw } from './html.mjs';
import { pageName } from './lesson.mjs';

const icon = (path) => raw(`<svg class="icon" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`);
// Each state has its own shape, so the page also works without colours.
const ICONS = {
  working: icon('<circle cx="10" cy="10" r="8"/><path d="M6.5 10.3l2.4 2.4 4.6-5"/>'),
  broken: icon('<path d="M6.7 2h6.6L18 6.7v6.6L13.3 18H6.7L2 13.3V6.7z"/><path d="M7.3 7.3l5.4 5.4M12.7 7.3l-5.4 5.4"/>'),
  unclear: icon('<path d="M10 2.5l8 14.5H2z"/><path d="M10 8v4M10 14.4v.1"/>'),
  untested: icon('<circle cx="10" cy="10" r="8" stroke-dasharray="3 3.3"/>'),
};
ICONS.unconfirmed = ICONS.untested;
const WORDS = { working: 'Working', broken: 'Broken', unclear: 'Not sure', untested: 'Not tested', unconfirmed: 'Not tested' };
const TYPES = { 'black-box': 'used like a user', 'white-box': 'checked in the code' };
const SEVERITY = { high: 'High', medium: 'Medium', low: 'Low' };
const CAUSES = {
  flaky: 'Sometimes passes and sometimes fails, without any change',
  environment: 'The test could not run',
  'test-bug': 'The test itself is wrong and must be corrected',
  undefined: 'Failed twice, but nobody has looked for the cause yet',
};
const RANK = ['high', 'medium', 'low'];
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Failing tests of one use case that point to the same place in the code are one problem. The user's view is shown first. */
export function problemsOf(useCases, results) {
  const problems = new Map();
  const bugs = results.filter((r) => r.cause === 'app-bug').sort((a, b) => a.type.localeCompare(b.type));
  for (const r of bugs) {
    const useCase = useCases.find((u) => u.id === r.useCaseId);
    if (!useCase || useCase.status === 'rejected') continue;
    // A fix starts with its place, like "lib/orders.ts:28 - save the city". The rest may be worded differently.
    const place = /^\S+:\d+/.exec(r.suggestedFix)?.[0] ?? r.suggestedFix;
    const key = `${r.useCaseId}|${place}`;
    const known = problems.get(key);
    if (known) {
      known.types.push(r.type);
      known.tests.push(r.test);
      known.evidence.push(...(r.evidence ?? []));
      if (RANK.indexOf(r.severity) < RANK.indexOf(known.severity)) known.severity = r.severity;
    } else problems.set(key, { ...r, useCase, types: [r.type], tests: [r.test], evidence: [...(r.evidence ?? [])] });
  }
  const order = (p) => [RANK.indexOf(p.severity), RANK.indexOf(p.useCase.priority)];
  const list = [...problems.values()].sort((a, b) => order(a)[0] - order(b)[0] || order(a)[1] - order(b)[1] || a.useCaseId.localeCompare(b.useCaseId));
  // The first, second... problem of the same use case.
  return list.map((p, i) => ({ ...p, number: list.slice(0, i + 1).filter((x) => x.useCaseId === p.useCaseId).length }));
}

function problemCard(p, image, lessons) {
  const lesson = lessons[p.lesson];
  const images = p.evidence.map(image).filter(Boolean);
  return html`<li><article class="card"${p.number === 1 && html` id="${p.useCaseId}"`}>
  <p class="meta"><span class="severity">${ICONS.broken} ${SEVERITY[p.severity]} severity</span><span>${p.useCase.feature}</span><span class="id">${p.useCaseId}</span></p>
  <h3>${p.useCase.title}</h3>
  <div class="compare">
    <div class="should"><h4>${ICONS.working} Expected</h4><p>${p.expected}</p></div>
    <div class="is"><h4>${ICONS.broken} What happens</h4><p>${p.actual}</p></div>
  </div>
  <div class="see${images.length ? '' : ' alone'}">
    <div><h4>See it yourself</h4><p class="soft">Start your app as usual, then:</p><ol>${p.reproduce.map((s) => html`<li>${s}</li>`)}</ol></div>
    ${images.length > 0 && html`<div>${images.map((src, i) => html`<details class="shot"><summary><img src="${src}" alt="The page when the test failed: ${p.useCase.title}"><span class="soft">The page when the test failed${images.length > 1 && ` (${i + 1} of ${images.length})`}. <u class="more">Make larger</u><u class="less">Make smaller</u></span></summary></details>`)}</div>`}
  </div>
  <div class="fix">
    <div><h4>Suggested fix</h4><p>${p.suggestedFix}</p></div>
    <div><h4>Code behind this use case</h4><ul class="files">${p.useCase.files.map((f) => html`<li><code>${f}</code></li>`)}</ul></div>
    <p class="soft">Found when ${[...new Set(p.types)].sort().map((t) => TYPES[t]).join(' and when ')}.</p>
  </div>
  ${lesson && html`<div class="learn"><a href="lessons/${pageName(p.lesson, p)}">Learn why</a><p><strong>${lesson.title}.</strong> ${lesson.short}</p></div>`}
</article></li>`;
}

const why = (u) => (u.state === 'unconfirmed'
  ? html`You have not confirmed what should happen. Use <code>/qa-mentor:map</code>.`
  : html`There is no test for it yet. Use <code>/qa-mentor:test</code>.`);

/**
 * data: { name, testedAt, commit, useCases, results, summary, changed: Set of ids, lessons, css }
 * image: turns an evidence path into a data: address, or null
 */
export function renderPage(data, image) {
  const { name, testedAt, commit, useCases, results, summary, changed, lessons, css } = data;
  const all = summary.features.flatMap((f) => f.useCases);
  const problems = problemsOf(useCases, results);
  const untested = all.filter((u) => ['untested', 'unconfirmed'].includes(u.state));
  const unsure = all.flatMap((u) => u.problems.filter((r) => r.cause !== 'app-bug').map((r) => ({ ...r, title: u.title })));
  const { counts, features } = summary;

  const tile = (href, state, label, number, note) => html`<li class="${state}"><a href="${href}"><span>${ICONS[state]} ${label}</span><strong>${number}</strong><span class="soft">${note}</span></a></li>`;

  return html`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<title>${name}: what works and what does not</title>
<style>${raw(css)}</style>
</head>
<body>
<div class="wrap">
<header>
  <h1>${name}: what works and what does not</h1>
  <p class="soft">${testedAt ? html`Last tested ${testedAt}${commit && html`, version <code>${commit}</code>`}` : 'Nothing has been tested yet'}</p>
</header>
<main>
<ul class="tiles">
  ${tile('#map', 'working', 'Features working', counts.working, `of ${plural(features.length, 'feature')}`)}
  ${tile('#problems', 'broken', 'Features broken', counts.broken, plural(problems.length, 'problem to fix', 'problems to fix'))}
  ${tile(untested.length ? '#untested' : '#map', 'untested', 'Not tested yet', untested.length, `of ${plural(all.length, 'use case')}`)}
</ul>
${changed.size > 0 && html`<p class="notice">${ICONS.unclear}<span>The code of ${plural(changed.size, 'tested use case')} has changed since the last test, so the result may be out of date. Use <code>/qa-mentor:test</code> to test again.</span></p>`}

<section id="problems">
  <h2>Problems to fix</h2>
  ${problems.length
    ? html`<p class="lead">Most serious first. In each one, the app does not do what you confirmed.</p><ol class="problems">${problems.map((p) => problemCard(p, image, lessons))}</ol>`
    : html`<p class="empty">${results.length ? 'No problems were found in the use cases that were tested. This does not mean that there are none.' : html`There are no results yet. Use <code>/qa-mentor:test</code> to test your app.`}</p>`}
</section>

${unsure.length > 0 && html`<section id="unsure">
  <h2>Not sure</h2>
  <p class="lead">These tests gave no clear answer. They are not counted as problems in your app.</p>
  <ul class="plain">${unsure.map((r) => html`<li class="unclear"><h3>${ICONS.unclear} ${r.title}</h3><p>${CAUSES[r.cause]}. <span class="soft"><span class="id">${r.useCaseId}</span> <code>${r.test}</code></span></p><pre tabindex="0">${r.actual ?? (r.errors ?? []).join('\n\n')}</pre></li>`)}</ul>
</section>`}

${untested.length > 0 && html`<section id="untested">
  <h2>Not tested yet</h2>
  <p class="lead">Nobody knows if these work.</p>
  <ul class="plain">${untested.map((u) => html`<li class="untested"><h3>${ICONS.untested} ${u.title}</h3><p class="soft">${u.feature} <span class="id">${u.id}</span></p><p>${why(u)}</p></li>`)}</ul>
</section>`}

<section id="map">
  <h2>Use case map</h2>
  ${features.length ? html`<ul class="legend">${['working', 'broken', 'unclear', 'untested'].map((s) => html`<li class="${s}">${ICONS[s]} ${WORDS[s]}</li>`)}</ul>
  <div class="map">${features.map((f) => html`<section class="feature">
    <header><h3>${f.name}</h3><span class="state ${f.state}">${ICONS[f.state]} ${f.state === 'untested' && f.useCases.some((u) => u.state === 'working') ? 'Partly tested' : WORDS[f.state]}</span></header>
    <ul>${f.useCases.map((u) => html`<li class="${u.state}">${ICONS[u.state]}<div>${u.state === 'broken' ? html`<a href="#${u.id}">${u.title}</a>` : u.title}
      <p><span class="id">${u.id}</span> ${WORDS[u.state]}${u.types.length > 0 && `, ${u.types.map((t) => TYPES[t]).join(' and ')}`}${changed.has(u.id) && '. Code changed since the test'}</p></div></li>`)}</ul>
  </section>`)}</div>` : html`<p class="empty">There are no use cases yet. Use <code>/qa-mentor:map</code> to find them.</p>`}
</section>
</main>
<footer>
  <p>This page covers only the use cases listed here. A passing test shows that one example works. It does not prove that the app has no other problems. The screenshots can show data from your app, so look at them before you share this file.</p>
</footer>
</div>
</body>
</html>
`.toString();
}
