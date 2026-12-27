// The review page. Text from the project is only ever added as text, never as HTML.
let useCases = JSON.parse(document.getElementById('data').textContent);
const first = new Map(useCases.map((u) => [u.id, JSON.stringify(u)]));
const app = document.getElementById('app');
const editing = new Set(), opened = new Set();
let filter = useCases.some((u) => u.status === 'unconfirmed') ? 'unconfirmed' : 'all';
let words = '';
let shown = new Set(); // rows stay in place after an answer, until the filter changes
let busy = false;

function el(tag, options = {}, ...children) {
  const { on = {}, ...attributes } = options;
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attributes)) if (v !== false && v != null) node.setAttribute(k, v === true ? '' : v);
  for (const [k, v] of Object.entries(on)) node.addEventListener(k, v);
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}
const button = (text, click, more = {}) => el('button', { type: 'button', on: { click }, ...more }, text);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const get = (id) => useCases.find((u) => u.id === id);

const FILTERS = {
  unconfirmed: ['To review', (u) => u.status === 'unconfirmed'],
  question: ['With a question', (u) => u.question],
  confirmed: ['Confirmed', (u) => u.status === 'confirmed'],
  rejected: ['Rejected', (u) => u.status === 'rejected'],
  all: ['All', () => true],
};

function choose() {
  const text = words.toLowerCase().trim();
  shown = new Set(useCases.filter((u) => FILTERS[filter][1](u)
    && (!text || [u.id, u.feature, u.title, u.expected].join(' ').toLowerCase().includes(text))).map((u) => u.id));
}

function say(message) {
  const note = document.getElementById('note');
  note.textContent = message;
  note.hidden = !message;
}

async function post(path, data) {
  if (busy) return false;
  busy = true;
  try {
    const response = await fetch(path, { method: 'POST', body: JSON.stringify(data) }).catch(() => null);
    if (!response) throw new Error('This was not saved, because the review is closed. Ask Claude to open it again. Your earlier answers are safe.');
    if (!response.ok) throw new Error(await response.text());
    say('');
    return await response.json();
  } catch (e) {
    say(e.message);
    return false;
  } finally { busy = false; }
}

async function save(answers, ids, focus) {
  const saved = await post('answer', answers);
  if (!saved) return;
  useCases = saved;
  for (const id of ids) {
    editing.delete(id);
    document.getElementById(id)?.replaceWith(row(get(id)));
  }
  numbers();
  document.querySelector(`#${ids[0]} [data-do="${focus}"]`)?.focus();
}

function toggle(id, set, focus) {
  if (!set.delete(id)) set.add(id);
  document.getElementById(id).replaceWith(row(get(id)));
  document.querySelector(`#${id} [data-do="${focus}"]`)?.focus();
}

const question = (u, help) => u.question && el('div', { class: 'question' }, el('h4', {}, 'Please decide'), el('p', {}, u.question), el('p', { class: 'soft' }, help));

const list = (title, items, tag = 'ul') => items.length > 0 && el('div', {}, el('h4', {}, title), el(tag, {}, items.map((i) => el('li', {}, i))));

function editor(u) {
  const field = (name, label, value, rows, help) => el('label', { class: `field ${name}` }, el('span', {}, label, help && el('small', {}, ` ${help}`)),
    rows ? el('textarea', { name, rows }, value) : el('input', { name, value }));
  const lines = (text) => text.split('\n').map((l) => l.trim()).filter(Boolean);
  const form = el('form', { on: { submit: (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    if (![f.expected, f.title, f.steps, f.actor].every((text) => text.trim())) return say('Only "Before you start" may be empty.');
    save({ correct: { [u.id]: {
      title: f.title.trim(), actor: f.actor.trim(), expected: f.expected.trim(), priority: f.priority,
      preconditions: lines(f.preconditions), steps: lines(f.steps), ...(u.question && { question: null }),
    } } }, [u.id], 'edit');
  } } },
  question(u, 'Write your decision as the expected result.'),
  field('expected', 'Expected result', u.expected, 4, 'What should really happen, even if the app does something else today.'),
  field('title', 'Title', u.title),
  field('preconditions', 'Before you start', u.preconditions.join('\n'), 3, 'One per line'),
  field('steps', 'Steps', u.steps.join('\n'), 4, 'One per line'),
  field('actor', 'Who', u.actor),
  el('label', { class: 'field' }, el('span', {}, 'Priority'), el('select', { name: 'priority' },
    ['high', 'medium', 'low'].map((p) => el('option', { value: p, selected: p === u.priority }, p)))),
  el('p', { class: 'actions' }, el('button', { class: 'main' }, 'Save and confirm'), button('Cancel', () => { say(''); toggle(u.id, editing, 'edit'); })));
  return form;
}

function row(u) {
  const open = opened.has(u.id);
  const changed = JSON.stringify(u) !== first.get(u.id);
  const confirm = () => save(u.question ? { correct: { [u.id]: { question: null } } } : { confirm: [u.id] }, [u.id], 'undo');
  const status = { confirmed: '✓ Confirmed', rejected: '✕ Rejected', unconfirmed: 'To review' }[u.status];
  return el('tr', { id: u.id, class: u.status },
    el('td', { class: 'number' }, u.id),
    el('td', { class: 'what' }, el('strong', {}, u.title), el('span', { class: 'soft' }, u.actor),
      button(open ? 'Hide steps' : 'Show steps', () => toggle(u.id, opened, 'steps'), { class: 'link', 'aria-expanded': String(open), 'data-do': 'steps' }),
      open && el('div', { class: 'details' }, list('Before you start', u.preconditions), list('Steps', u.steps, 'ol'), list('Code', u.files))),
    editing.has(u.id) ? el('td', { colspan: 3 }, editor(u)) : [
      el('td', { class: 'expected' }, el('p', {}, u.expected),
        question(u, 'Confirm if the expected result above is right. If not, use Edit.')),
      el('td', { class: `priority ${u.priority}` }, u.priority),
      el('td', { class: 'decision' }, el('span', { class: 'status' }, status), el('p', { class: 'actions' },
        u.status !== 'confirmed' && button('Confirm', confirm, { class: 'main', 'data-do': 'confirm' }),
        button('Edit', () => { toggle(u.id, editing); document.querySelector(`#${u.id} textarea`).focus(); }, { 'data-do': 'edit' }),
        u.status !== 'rejected' && button('Reject', () => save({ reject: [u.id] }, [u.id], 'undo'), { 'data-do': 'reject' }),
        changed && button('Undo', () => save({ undo: u.id }, [u.id], 'confirm'), { class: 'link', 'data-do': 'undo' }))),
    ]);
}

const easy = (feature) => useCases.filter((u) => u.feature === feature && u.status === 'unconfirmed' && !u.question && shown.has(u.id) && !editing.has(u.id)).map((u) => u.id);

function table() {
  choose();
  const features = [...new Set(useCases.filter((u) => shown.has(u.id)).map((u) => u.feature))];
  document.getElementById('tables').replaceChildren(...features.map((feature) => el('section', { 'data-feature': feature },
    el('div', { class: 'head' }, el('h2', {}, feature),
      button('', () => { const ids = easy(feature); save({ confirm: ids }, ids, 'undo'); }, { class: 'every' })),
    el('table', {}, el('thead', {}, el('tr', {}, ['ID', 'Use case', 'Expected result', 'Priority', 'Your decision'].map((h) => el('th', { scope: 'col' }, h)))),
      el('tbody', {}, useCases.filter((u) => u.feature === feature && shown.has(u.id)).map(row))))),
  ...(features.length ? [] : [el('p', { class: 'empty' }, words ? 'Nothing matches your search.' : 'Nothing here.')]));
  numbers();
}

function numbers() {
  const left = useCases.filter((u) => u.status === 'unconfirmed').length;
  document.getElementById('left').textContent = left ? `${useCases.length - left} of ${useCases.length} decided` : `All ${useCases.length} decided`;
  const bar = document.getElementById('bar');
  bar.max = useCases.length;
  bar.value = useCases.length - left;
  document.getElementById('filters').replaceChildren(...Object.entries(FILTERS).map(([key, [name, test]]) =>
    button(`${name} ${useCases.filter(test).length}`, () => { filter = key; table(); document.querySelector('#filters [aria-pressed="true"]').focus(); }, { 'aria-pressed': String(filter === key) })));
  for (const section of document.querySelectorAll('[data-feature]')) {
    const count = easy(section.dataset.feature).length;
    const every = section.querySelector('.every');
    every.hidden = count < 2;
    every.textContent = `Confirm ${count} without a question`;
  }
}

async function finish() {
  if (editing.size && !confirm(`${plural(editing.size, 'edit')} not saved. Finish anyway?`)) return;
  if (!await post('finish', {})) return;
  editing.clear();
  const left = useCases.filter((u) => u.status === 'unconfirmed').length;
  app.replaceChildren(el('h1', {}, 'Your answers are saved'), el('p', { class: 'lead' },
    `${left ? `${plural(left, 'use case')} not decided yet. They will not be tested. ` : ''}You can close this tab and go back to Claude Code.`));
}

app.append(
  el('header', {}, el('h1', {}, 'What should your app do?'),
    el('p', { class: 'lead' }, 'Claude guessed these use cases from your code. Code can be wrong, so you decide. Only confirmed use cases are tested. Every answer is saved at once.')),
  el('div', { class: 'bar' },
    el('div', { class: 'progress' }, el('progress', { id: 'bar', 'aria-labelledby': 'left' }), el('span', { id: 'left', role: 'status' }), button('Finish', finish, { class: 'main' })),
    el('div', { class: 'tools' }, el('div', { id: 'filters', role: 'group', 'aria-label': 'Show' }),
      el('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search the use cases', on: { input: (e) => { words = e.target.value; table(); } } })),
    el('p', { id: 'note', role: 'alert', hidden: true })),
  el('main', { id: 'tables' }));
table();
addEventListener('beforeunload', (e) => { if (editing.size) e.preventDefault(); });
