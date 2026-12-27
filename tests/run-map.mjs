// Runs the real map skill on a copy of the sample app and compares the result with the expected list.
// This calls Claude and uses your plan or API credit. Claude works in a copy, away from the expected list.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { folder, PLUGIN, remove, REPO, sampleApp } from './helpers.mjs';

function claude(cwd, prompt, extra = []) {
  // On Windows claude is a .cmd file, which only a shell can start.
  const shell = process.platform === 'win32';
  const args = ['-p', '--plugin-dir', shell ? `"${PLUGIN}"` : PLUGIN, '--output-format', 'json', '--permission-mode', 'manual',
    '--setting-sources', 'project', '--strict-mcp-config', '--max-budget-usd', '3', ...extra];
  return new Promise((done, stop) => {
    const child = spawn('claude', args, { cwd, shell, env: { ...process.env, CI: '1' } }); // CI: answer in the chat, open no page
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', stop);
    child.on('close', () => {
      let r;
      try { r = JSON.parse(out); } catch { return stop(new Error(`claude failed: ${err || out}`)); }
      // Without this, a login or budget problem would look like a bad map.
      if (r.is_error) return stop(new Error(`claude did not finish: ${r.result ?? r.subtype}`));
      done(r);
    });
    child.stdin.end(prompt);
  });
}

function fingerprint(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name)).filter((p) => !p.includes('.qa-mentor')).sort()
    .map((p) => `${p} ${createHash('sha1').update(readFileSync(p)).digest('hex')}`).join('\n');
}

// Only what the user reads counts. File paths such as app/events/ would make matching too easy.
const text = (u) => [u.title, ...u.preconditions, ...u.steps, u.expected].join('\n');
const has = (words, text) => words.every((w) => new RegExp(w, 'i').test(text));
const ids = (list) => (list.length ? ` -> ${list.map((u) => u.id).join(', ')}` : '');
let failed = 0;
function report(ok, text) {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${text}`);
}

const app = sampleApp();
const python = folder({ 'requirements.txt': 'django', 'manage.py': 'print("hi")' });
const before = fingerprint(app);
const pythonBefore = fingerprint(python);
const [mapped, refused] = await Promise.all([claude(app, '/qa-mentor:map'), claude(python, '/qa-mentor:map')]);

const file = join(app, '.qa-mentor', 'usecases.json');
const found = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).useCases : [];
const expected = JSON.parse(readFileSync(join(REPO, 'tests/expected/mini-booking.json'), 'utf8'));

for (const e of expected.useCases) {
  const match = found.filter((u) => u.files.includes(e.file) && has(e.words, text(u)));
  report(match.length, e.name + ids(match));
}
const asked = found.filter((u) => u.question && has(expected.question.words, u.question));
report(asked.length, `Asked: ${expected.question.name}${ids(asked)}`);
report(found.length && found.every((u) => u.status === 'unconfirmed'), `All ${found.length} use cases are unconfirmed`);
report(fingerprint(app) === before, 'No app file changed');
report(fingerprint(python) === pythonBefore && !existsSync(join(python, '.qa-mentor')) && has(['Next\\.js', 'Node\\.js'], refused.result),
  'Python project refused with the reason, nothing written');
remove(python);
const blocked = mapped.permission_denials ?? [];
report(!blocked.length, `No blocked tool calls${blocked.length ? `: ${JSON.stringify(blocked).slice(0, 800)}` : ''}`);

// Second turn: answer like a user. "Confirm all" on a feature must not confirm its open questions.
let answered;
const target = asked[0];
if (target) {
  const trap = found.find((u) => u.question && !asked.includes(u));
  const rejected = found.find((u) => !u.question && u.feature !== trap?.feature);
  const reply = `Reject ${rejected.id}. ${target.id}: yes, the places should become free again.`
    + (trap ? ` Confirm all use cases in "${trap.feature}".` : '');
  // In the app the user allows these two when asked. Here this file does it.
  const settings = join(app, '.qa-mentor', 'allow.json');
  writeFileSync(settings, JSON.stringify({ permissions: { allow: [
    'Edit(.qa-mentor/draft.json)', `Bash(node "${PLUGIN.replaceAll('\\', '/')}/scripts/usecases.mjs" *)`] } }));
  answered = await claude(app, reply, ['--resume', mapped.session_id, '--settings', '.qa-mentor/allow.json']);
  const after = JSON.parse(readFileSync(file, 'utf8')).useCases;
  const wanted = (u) => (u.id === rejected.id ? 'rejected'
    : u.id === target.id || (u.feature === trap?.feature && !u.question) ? 'confirmed' : 'unconfirmed');
  const wrong = found.filter((u) => after.find((x) => x.id === u.id)?.status !== wanted(u));
  console.log(`Test answer: ${reply}`);
  report(!wrong.length, `Only the given answers were saved${wrong.length ? `, wrong:${ids(wrong)}` : ''}`);
  report(!after.find((u) => u.id === target.id).question, 'The answered question is closed');
  report(!trap || after.find((u) => u.id === trap.id).question, 'The unanswered question is still open');
  report(fingerprint(app) === before, 'No app file changed after the answer');
  const stopped = answered.permission_denials ?? [];
  report(!stopped.length, `No blocked tool calls while saving${stopped.length ? `: ${JSON.stringify(stopped).slice(0, 800)}` : ''}`);
  writeFileSync(join(app, '.qa-mentor', 'reply-2.md'), answered.result);
}

for (const [name, r] of [['map', mapped], ['refuse', refused], ['answer', answered]].filter(([, r]) => r)) {
  console.log(`${name}: ${Math.round(r.duration_ms / 1000)} s, ${r.num_turns} turns, $${r.total_cost_usd?.toFixed(2)} (list-price estimate), session ${r.session_id}`);
}
if (existsSync(file)) writeFileSync(join(app, '.qa-mentor', 'reply.md'), mapped.result);
console.log(`Sample copy: ${app}\nRefusal message: ${refused.result}`);
process.exitCode = failed ? 1 : 0;
