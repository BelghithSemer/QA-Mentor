{
  const $ = (id) => document.getElementById(id), esc = Scene.esc;
  const lessons = COURSE.flatMap((c) => c.lessons);
  const stage = Scene.mount($('scene'));
  const store = {
    get(key, other) { try { return JSON.parse(localStorage.getItem('qa-mentor-' + key)) ?? other; } catch { return other; } },
    set(key, value) { try { localStorage.setItem('qa-mentor-' + key, JSON.stringify(value)); } catch { /* the course works without it */ } },
  };
  const done = new Set(store.get('done', []));
  const tick = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-11"/></svg>';
  const looks = (c) => `--stage:var(--${c.colour})`;
  let lesson = null, at = 0, paused = false;

  // ---------- Theme ----------
  const theme = store.get('theme', null);
  if (theme) document.documentElement.dataset.theme = theme;
  $('theme').onclick = () => {
    const root = document.documentElement, dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    store.set('theme', root.dataset.theme);
  };

  // ---------- Lesson list ----------
  function list() {
    $('course').innerHTML = COURSE.map((c) => {
      const n = c.lessons.filter((l) => done.has(l.slug)).length;
      return `<details style="${looks(c)}"${c.lessons.includes(lesson) ? ' open' : ''}><summary><i class="tile">${Scene.picture(...c.picture)}</i><b>${esc(c.name)}</b><span>${n}/${c.lessons.length}</span></summary><ul>${c.lessons.map((l) =>
        `<li><a href="#${l.slug}"${l === lesson ? ' aria-current="page"' : ''}>${esc(l.title)}${done.has(l.slug) ? `<i title="Finished">${tick}<span class="hide">finished</span></i>` : ''}</a></li>`).join('')}</ul></details>`;
    }).join('') + `<div class="progress"><p>${done.size} of ${lessons.length} lessons finished</p><div><b style="width:${(100 * done.size) / lessons.length}%"></b></div></div>`;
  }
  const menu = (open) => { document.body.classList.toggle('menu', open); $('menu').setAttribute('aria-expanded', open); };
  $('menu').onclick = () => menu(!document.body.classList.contains('menu'));
  $('course').addEventListener('click', (e) => e.target.closest('a') && menu(false));

  // ---------- One step ----------
  function sceneAt(i) { const s = Scene.empty(); lesson.steps.slice(0, i + 1).forEach((x) => Scene.apply(s, x.scene)); return s; }
  function show(state) {
    stage.draw(state);
    $('hud').innerHTML = state.hud.map((h) => `<div class="${h.tone}"><dt>${esc(h.name)}</dt><dd>${esc(h.value)}</dd></div>`).join('');
  }
  function render() {
    const step = lesson.steps[at], n = lesson.steps.length, next = lessons[lessons.indexOf(lesson) + 1];
    document.title = `${lesson.title} - QA Mentor`;
    $('layout').style = looks(COURSE.find((c) => c.name === lesson.chapter));
    $('chapter').textContent = lesson.chapter;
    $('title').textContent = lesson.title;
    $('summary').textContent = lesson.summary;
    $('count').textContent = `Step ${at + 1} of ${n}`;
    $('step-title').textContent = step.title;
    $('text').innerHTML = step.text.map((t) => `<p>${esc(t)}</p>`).join('') + (step.lab ? '<div id="lab"></div>' : '') +
      (step.question ? `<p class="ask">${esc(step.question)}</p><div id="answers">${step.options.map((o, i) => `<button data-i="${i}">${esc(o.text)}</button><p class="reply" hidden></p>`).join('')}</div>` : '') +
      step.words.map((w) => `<dl class="word"><dt>${esc(w.word)}</dt><dd>${esc(w.meaning)}</dd></dl>`).join('');
    $('steps').innerHTML = lesson.steps.map((s, i) => `<li><a href="#${lesson.slug}-${i + 1}"${i === at ? ' aria-current="step"' : ''} class="${i < at ? 'past' : ''}"><b>${i + 1}</b><span>${esc(s.title)}</span></a></li>`).join('');
    $('back').disabled = at === 0 && lesson === lessons[0];
    $('next').textContent = at < n - 1 ? `Next: ${lesson.steps[at + 1].title}` : next ? `Next lesson: ${next.title}` : 'Back to the first lesson';
    if (at === n - 1 && !done.has(lesson.slug)) { done.add(lesson.slug); store.set('done', [...done]); }
    list();
    show(sceneAt(at));
    if (step.lab) lab(LABS[step.lab]);
    $('panel').scrollTop = 0;
    store.set('last', location.hash.slice(1));
  }

  // ---------- Questions ----------
  $('text').addEventListener('click', (e) => {
    const b = e.target.closest('#answers button');
    if (!b) return;
    const o = lesson.steps[at].options[b.dataset.i];
    for (const r of document.querySelectorAll('.reply')) r.hidden = true;
    for (const x of document.querySelectorAll('#answers button')) x.className = '';
    b.className = o.right ? 'right' : 'wrong';
    b.nextElementSibling.textContent = (o.right ? '' : 'Not quite. ') + o.reply;
    b.nextElementSibling.hidden = false;
  });

  // ---------- Experiments ----------
  function lab(def) {
    const v = {}, memo = def.memory?.();
    for (const c of def.controls) if (c.type !== 'button') v[c.id] = c.type === 'range' ? c.value : !!c.on;
    $('lab').innerHTML = def.controls.map((c) => c.type === 'range'
      ? `<label class="range" for="c-${c.id}"><span>${esc(c.label)}</span><output id="o-${c.id}"></output><input id="c-${c.id}" type="range" min="${c.min}" max="${c.max}" step="${c.step || 1}" value="${c.value}"></label>`
      : c.type === 'toggle' ? `<label class="toggle" for="c-${c.id}"><input id="c-${c.id}" type="checkbox"${c.on ? ' checked' : ''}><span>${esc(c.label)}</span></label>`
        : `<button id="c-${c.id}">${esc(c.label)}</button>`).join('') + '<p id="say"></p>';
    const run = (act) => {
      const out = def.run(v, memo, act);
      show(Scene.apply(Scene.empty(), out.scene));
      $('say').textContent = out.say;
      $('say').className = out.tone || '';
      for (const c of def.controls) if (c.type === 'range') { $('c-' + c.id).value = v[c.id]; $('o-' + c.id).textContent = c.show ? c.show(v[c.id]) : v[c.id]; }
    };
    for (const c of def.controls) {
      const el = $('c-' + c.id);
      if (c.type === 'button') el.onclick = () => { Object.assign(v, c.set); run(c.act); };
      else el.oninput = () => { v[c.id] = c.type === 'range' ? +el.value : el.checked; run(false); };
    }
    run(false);
  }

  // ---------- Moving ----------
  const go = (l, i) => { location.hash = i ? `${l.slug}-${i + 1}` : l.slug; };
  function move(by) {
    const i = lessons.indexOf(lesson), to = at + by;
    if (to >= 0 && to < lesson.steps.length) go(lesson, to);
    else if (by > 0) go(lessons[(i + 1) % lessons.length], 0);
    else if (i > 0) go(lessons[i - 1], lessons[i - 1].steps.length - 1);
  }
  function route() {
    const name = location.hash.slice(1), m = name.match(/^(.*)-(\d+)$/);
    const exact = lessons.find((l) => l.slug === name), other = m && lessons.find((l) => l.slug === m[1]);
    const before = document.body.classList.contains('home') ? null : lesson;
    document.body.classList.toggle('home', !exact && !other);
    if (!exact && !other) {
      menu(false);
      document.title = 'QA Mentor';
      const last = store.get('last', '').replace(/^#/, ''), l = lessons.find((x) => last.replace(/-\d+$/, '') === x.slug);
      Home.show({ done, last: l && { to: last, title: l.title }, looks });
      const part = name && document.getElementById(name);
      if (part) part.scrollIntoView(); else scrollTo(0, 0);
      return;
    }
    if (!before) scrollTo(0, 0);
    lesson = exact || other;
    at = exact || !other ? 0 : Math.min(Math.max(+m[2], 1), lesson.steps.length) - 1;
    render();
    // On a phone, a step starts at the top of the picture.
    if (before && innerWidth <= 900) scrollTo({ top: before === lesson ? $('stage').offsetTop - 60 : 0 });
  }
  $('next').onclick = () => move(1);
  $('back').onclick = () => move(-1);
  $('replay').onclick = () => { if (paused) pause(); stage.replay(); };
  function pause() { paused = !paused; stage.pause(paused); $('pause').setAttribute('aria-pressed', paused); $('pause').lastElementChild.textContent = paused ? 'Play' : 'Pause'; }
  $('pause').onclick = pause;
  addEventListener('hashchange', route);
  addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); return; }
    if (e.key === 'Escape') menu(false);
    if (e.ctrlKey || e.metaKey || e.altKey || $('search').open || e.target.closest('input') || document.body.classList.contains('home')) return;
    if (e.key === 'ArrowRight') move(1);
    else if (e.key === 'ArrowLeft') move(-1);
    else if (e.key === 'r') $('replay').click();
    else if (e.key === ' ' && !e.target.closest('button,a,summary')) { e.preventDefault(); pause(); }
  });

  // ---------- Search ----------
  const index = lessons.flatMap((l) => [
    { kind: 'Lesson', name: l.title, more: l.summary, to: l.slug, all: (l.title + ' ' + l.summary + ' ' + l.chapter + ' ' + l.steps.map((s) => s.title + ' ' + s.text.join(' ')).join(' ')).toLowerCase() },
    ...l.steps.flatMap((s, i) => s.words.map((w) => ({ kind: 'Word', name: w.word, more: w.meaning, to: `${l.slug}-${i + 1}`, all: (w.word + ' ' + w.meaning).toLowerCase() }))),
  ]);
  function search() {
    const q = $('query').value.trim().toLowerCase(), parts = q.split(/\s+/);
    const hits = index.filter((x) => (q ? parts.every((p) => x.all.includes(p)) : x.kind === 'Word'))
      .map((x) => ({ x, score: q ? (x.name.toLowerCase().startsWith(q) ? 2 : 0) + (x.name.toLowerCase().includes(q) ? 2 : 0) : 0 }))
      .sort((a, b) => b.score - a.score || (q ? 0 : a.x.name.localeCompare(b.x.name)));
    $('hits').innerHTML = hits.map(({ x }) => `<li><a href="#${x.to}"><span>${x.kind}</span><b>${esc(x.name)}</b>${esc(x.more)}</a></li>`).join('') || '<li class="none">Nothing found. Try a shorter word.</li>';
  }
  function openSearch() { $('query').value = ''; search(); if (!$('search').open) $('search').showModal(); $('query').focus(); }
  $('find').onclick = openSearch;
  $('query').oninput = search;
  $('query').onkeydown = (e) => { if (e.key === 'Enter') $('hits').querySelector('a')?.click(); if (e.key === 'Escape') { e.preventDefault(); $('search').close(); } };
  $('search').onclick = (e) => { if (e.target === $('search') || e.target.closest('a')) $('search').close(); };

  route();
  document.fonts?.ready.then(() => { if (document.body.classList.contains('home')) Home.redraw(); else if (!lesson.steps[at].lab) show(sceneAt(at)); });
}
