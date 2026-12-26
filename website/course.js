// Reads the lesson texts. The format is explained in README.md.
const COURSE = [];
function chapter(name, text, look = {}) {
  const lessons = [];
  let lesson, step, option;
  for (const raw of text.split('\n')) {
    const line = raw.trim(), rest = line.slice(2).trim();
    if (!line) continue;
    if (line.startsWith('# ')) {
      const [title, summary] = rest.split(' | ');
      lesson = { title, summary, chapter: name, steps: [], slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') };
      lessons.push(lesson);
    } else if (line.startsWith('## ')) lesson.steps.push((step = { title: line.slice(3), text: [], scene: '', words: [], options: [] }));
    else if (line.startsWith('@ ')) step.scene = rest;
    else if (line.startsWith('% ')) step.lab = rest;
    else if (line.startsWith('? ')) step.question = rest;
    else if (line.startsWith('! ')) { const i = rest.indexOf(':'); step.words.push({ word: rest.slice(0, i), meaning: rest.slice(i + 1).trim().replace(/^./, (c) => c.toUpperCase()) }); }
    else if (step.question && /^[*-] /.test(line)) { option = rest.split(' -> '); step.options.push({ text: option[0], reply: option[1], right: line[0] === '*' }); }
    else step.text.push(line);
  }
  COURSE.push({ name, lessons, ...look });
}
