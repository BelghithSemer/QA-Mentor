const lesson = document.querySelector('.lesson');
const panels = [...lesson.querySelectorAll('section.panel')];
const dots = [...lesson.querySelectorAll('.dots i')];
const [back, next] = ['.back', '.next'].map((c) => lesson.querySelector(`.controls ${c}`));
const count = lesson.querySelector('.count');
let step = 1;

function go(to) {
  step = Math.min(panels.length, Math.max(1, to));
  lesson.dataset.step = step;
  panels.forEach((p, i) => { p.hidden = i !== step - 1; });
  dots.forEach((d, i) => d.classList.toggle('done', i < step));
  count.textContent = count.dataset.text.replace('{n}', step).replace('{total}', panels.length);
  next.textContent = step === panels.length ? next.dataset.again : next.dataset.next;
  if (step !== panels.length) answer(null);
}

function answer(button) {
  lesson.classList.toggle('answered', Boolean(button?.dataset.correct));
  for (const b of lesson.querySelectorAll('.answers button')) {
    b.setAttribute('aria-pressed', String(b === button));
    b.nextElementSibling.hidden = b !== button;
  }
}

back.addEventListener('click', () => { go(step - 1); if (step === 1) next.focus(); });
next.addEventListener('click', () => go(step === panels.length ? 1 : step + 1));
lesson.querySelector('.answers').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; answer(b); b.nextElementSibling.scrollIntoView({ block: 'nearest' }); });
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (e.key === 'ArrowRight') go(step + 1);
  else if (e.key === 'ArrowLeft') go(step - 1);
  else return;
  e.preventDefault();
});
go(1);
