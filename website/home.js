// The home page: the animated story at the top, the test runs and the chapter list.
const Home = (() => {
  const $ = (id) => document.getElementById(id), esc = Scene.esc;
  const STORY = [
    { name: 'Map', text: 'QA Mentor reads your code, lists what users can do, and asks you what each one should do. You confirm: shipping is free from $50.',
      scene: 'you=noor 1.2,3.1 You; ai=robot 3.7,4.35 QA Mentor; doc=doc(3) 6.2,3.1 Use cases; app=page(cart) 8.7,4.35 Your app; ai>doc go; you>ai ok; app>doc look' },
    { name: 'Test', text: 'It writes tests for what you confirmed and runs them against a private copy of your app. An order of exactly $50 pays for shipping. That is a bug.',
      scene: 'doc=doc(4) 1.2,3.1 Use cases; ai=robot 3.7,4.35 Runs the tests; app=page(cart) 6.2,3.1 Private copy; t=tiles($49.99+|$50.00-|$50.01+) 8.6,4.35 Results; doc>ai go; ai>app go; app>t bug; app !bad' },
    { name: 'Dashboard', text: 'One page shows what works, what is broken and what is not tested yet. Every problem comes with the steps and a suggested fix.',
      scene: 'you=noor 1.3,3.6 You; b=board(*Feature,*Result|Free from $50,-Broken|Place an order,+Works|Cancel an order,+Works|Write a review,?Not tested) 5.6,4.1 ; bug=bug 9,4.6 ; you>b look' },
    { name: 'Learn', text: 'A short animated lesson explains the idea behind the failure: bugs live at the limits. Next time, you will look there first.',
      scene: 'you=noor 1.3,3 You; t=tiles(below+|at-|above+) 4.6,4.1 The limit; tip=page(ok) 8.2,3 Now you know; you>t look; t>tip ok' },
  ];
  let stage, timer, now = 0;
  const redraw = () => stage?.draw(Scene.apply(Scene.empty(), STORY[now].scene));
  function tell(i) {
    now = i;
    for (const [n, b] of [...$('story').children].entries()) b.setAttribute('aria-pressed', n === i);
    $('story-text').textContent = STORY[i].text;
    redraw();
  }
  function first() {
    stage = Scene.mount($('hero'), { top: 26, bottom: 14 });
    $('story').innerHTML = STORY.map((s, i) => `<button data-i="${i}">${s.name}</button>`).join('');
    $('story').onclick = (e) => { const b = e.target.closest('button'); if (b) { clearInterval(timer); tell(+b.dataset.i); } };
    $('runs').innerHTML = [1, 2, 3].map((n) => `<div role="img" aria-label="Run ${n}: 20 of 20 bugs found"><b>Run ${n}</b>${Scene.picture('bug').repeat(20)}</div>`).join('');
    tell(0);
    // The story plays once, then stops on the last picture.
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => { if (now < STORY.length - 1) tell(now + 1); else clearInterval(timer); }, 6000);
  }
  function show({ done, last, looks }) {
    if (!stage) first();
    $('start').textContent = last ? 'Continue the course' : 'Start the free course';
    $('start').href = '#' + (last?.to || COURSE[0].lessons[0].slug);
    $('chapters').innerHTML = COURSE.map((c) => {
      const n = c.lessons.filter((l) => done.has(l.slug)).length, next = c.lessons.find((l) => !done.has(l.slug)) || c.lessons[0];
      return `<li><a href="#${next.slug}" style="${looks(c)}">${Scene.picture(...c.picture)}<div><h3>${esc(c.name)}</h3><p>${esc(c.about)}</p><small>${n ? `${n} of ${c.lessons.length} lessons finished` : `${c.lessons.length} lessons`}</small></div></a></li>`;
    }).join('');
  }
  return { show, redraw };
})();
