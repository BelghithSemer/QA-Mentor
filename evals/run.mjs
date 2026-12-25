// Runs the real test skill on a copy of the shop and compares the result with the answer key.
//   node evals/run.mjs           the shop with bugs
//   node evals/run.mjs --clean   the same shop with every known bug corrected, to count false alarms
//   --max-usd 8                  the most this run may cost
// This calls Claude and uses your plan or API credit. Every run is saved in evals/results, also a bad or unfinished one.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { copyShop, key, REPO, version } from './shop.mjs';

const PLUGIN = join(REPO, 'plugins', 'qa-mentor').replaceAll('\\', '/');
const TOOLS = ['vitest@5.1.2', '@playwright/test@1.66.1'];
const clean = process.argv.includes('--clean');
const maxUsd = process.argv.includes('--max-usd') ? Number(process.argv[process.argv.indexOf('--max-usd') + 1]) : 8;
if (!(maxUsd > 0)) throw new Error('--max-usd needs a number above 0');
const shell = process.platform === 'win32';

function command(name, args, cwd, input = '') {
  return new Promise((done, stop) => {
    const child = spawn(name, args, { cwd, shell });
    let out = '', err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', stop);
    child.on('close', (code) => done({ code, out, err }));
    child.stdin.end(input);
  });
}
async function must(...args) {
  const r = await command(...args);
  if (r.code !== 0) throw new Error(`${args[0]} ${args[1].join(' ')} failed:\n${r.err || r.out}`);
}

// Claude gets a copy with a neutral name and no history. The answer key stays here.
const work = mkdtempSync(join(tmpdir(), 'qam-'));
const app = join(work, 'shop');
copyShop(app, clean);
mkdirSync(join(app, '.qa-mentor'));
cpSync(join(REPO, 'evals', 'usecases.json'), join(app, '.qa-mentor', 'usecases.json'));
writeFileSync(join(app, '.gitignore'), 'node_modules/\n.next/\nnext-env.d.ts\n');
await must('npm', ['install', '-D', '--no-audit', '--no-fund', ...TOOLS], app);
await must('git', ['init', '-q'], app);
await must('git', ['add', '-A'], app);
await must('git', ['-c', 'user.name=dev', '-c', 'user.email=dev@example.com', 'commit', '-q', '-m', 'Start'], app);

const source = () => readdirSync(app, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile()).map((e) => relative(app, join(e.parentPath, e.name)).replaceAll('\\', '/'))
  .filter((p) => /^(app|lib)\/|^(package\.json|tsconfig\.json)$/.test(p) && !/\.(test|spec)\./.test(p)).sort()
  .map((p) => `${p} ${createHash('sha1').update(readFileSync(join(app, p))).digest('hex')}`).join('\n');
const before = source();
const testedVersion = version();

// The user would allow test files and the plugin's scripts when asked. Everything else stays blocked.
writeFileSync(join(work, 'settings.json'), JSON.stringify({ permissions: { allow: [`Bash(node "${PLUGIN}/scripts/*)`] } }));
const started = Date.now();
const run = await command('claude', ['-p', '--plugin-dir', shell ? `"${PLUGIN}"` : PLUGIN, '--output-format', 'stream-json', '--verbose',
  '--permission-mode', 'acceptEdits', '--setting-sources', 'project', '--strict-mcp-config', '--settings', '../settings.json', '--max-budget-usd', String(maxUsd)], app, '/qa-mentor:test');
const seconds = Math.round((Date.now() - started) / 1000);
writeFileSync(join(work, 'transcript.jsonl'), run.out);
const events = run.out.split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
// Claude gives a result each time it stops to wait for the tests. The cost is a running total, the rest is not.
const ends = events.filter((e) => e.type === 'result');
const end = ends.at(-1) ?? {};
const finished = end.subtype === 'success' && !end.is_error;
const init = events.find((e) => e.type === 'system' && e.subtype === 'init') ?? {};

// A run that looked at the answers does not count.
const calls = events.filter((e) => e.type === 'assistant').flatMap((e) => e.message.content).filter((c) => c.type === 'tool_use');
const peeked = calls.filter((c) => /answer-key|buggy-shop|[\\/]evals\b/i.test(JSON.stringify(c.input)));

const file = join(app, '.qa-mentor', 'results.json');
const { results } = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { results: [] };
const { useCases } = JSON.parse(readFileSync(join(app, '.qa-mentor', 'usecases.json'), 'utf8'));
const reports = results.filter((r) => r.cause === 'app-bug');
const reported = [...new Set(reports.map((r) => r.useCaseId))];
const planted = clean ? [] : key.bugs;
const found = planted.filter((b) => reported.includes(b.useCaseId));
const missed = planted.filter((b) => !reported.includes(b.useCaseId));
const falseAlarms = reported.filter((id) => !planted.some((b) => b.useCaseId === id));
const tested = (type) => new Set(results.filter((r) => r.type === type).map((r) => r.useCaseId)).size;

// Every picture named in the results must exist, or the user cannot see the problem.
const lostScreenshots = results.flatMap((r) => r.evidence ?? []).filter((e) => !existsSync(join(app, '.qa-mentor', e)));
const status = await command('git', ['status', '--porcelain'], app);
const unexpectedFiles = status.out.split('\n').map((l) => l.slice(3)).filter((p) => p && !/^(tests\/|vitest\.config\.|\.gitignore$)/.test(p));

const pendingFile = join(app, '.qa-mentor', 'pending.json');
const summary = {
  shop: clean ? 'clean' : 'with bugs',
  finished,
  ...(!finished && { error: String(end.result || end.subtype || run.err || 'no answer').slice(0, 500) }),
  version: testedVersion,
  date: new Date(started).toISOString(),
  model: init.model,
  claudeCode: init.claude_code_version,
  planted: planted.length,
  bugsFound: found.map((b) => b.id),
  missed: missed.map((b) => `${b.id} ${b.description}`),
  falseAlarms,
  // A person must read these: the report does not name the file with the planted bug.
  otherFileNamed: found.filter((b) => !reports.some((r) => r.useCaseId === b.useCaseId && r.suggestedFix?.includes(b.file))).map((b) => b.id),
  useCasesTested: { confirmed: useCases.filter((u) => u.status === 'confirmed').length, 'black-box': tested('black-box'), 'white-box': tested('white-box') },
  notSure: results.filter((r) => r.result === 'failed' && r.cause !== 'app-bug').map((r) => `${r.useCaseId} ${r.cause}`),
  waitingForCause: existsSync(pendingFile) ? JSON.parse(readFileSync(pendingFile, 'utf8')).length : 0,
  appCodeChanged: source() !== before,
  unexpectedFiles,
  screenshots: results.flatMap((r) => r.evidence ?? []).length,
  lostScreenshots,
  lookedAtAnswers: peeked.length > 0,
  blockedCalls: ends.flatMap((e) => e.permission_denials ?? []).map((d) => `${d.tool_name}: ${JSON.stringify(d.tool_input).slice(0, 200)}`),
  seconds,
  costUsd: Number((end.total_cost_usd ?? 0).toFixed(2)),
  turns: ends.reduce((n, e) => n + (e.num_turns ?? 0), 0),
  // Shown so a person can check that the reported reason is the planted one.
  reports: reports.map(({ useCaseId, type, severity, actual, suggestedFix }) => ({ useCaseId, type, severity, actual, suggestedFix })),
};

// The published file must not show the folders of this computer.
const hide = (value) => {
  if (typeof value === 'string') return [work, tmpdir(), REPO, homedir()].reduce((t, p) => t.replaceAll(p, '...').replaceAll(p.replaceAll('\\', '/'), '...').replaceAll(p.replaceAll('\\', '\\\\'), '...'), value);
  if (Array.isArray(value)) return value.map(hide);
  return value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, hide(v)])) : value;
};
const text = JSON.stringify(hide(summary), null, 2) + '\n';
const folder = join(REPO, 'evals', 'results', testedVersion);
mkdirSync(folder, { recursive: true });
const name = clean ? 'clean' : 'bugs';
const number = readdirSync(folder).filter((f) => f.startsWith(`${name}-`)).length + 1;
writeFileSync(join(folder, `${name}-${number}.json`), text);
writeFileSync(join(work, 'reply.md'), end.result ?? '');
console.log(`${text}Work folder: ${work}`);
process.exitCode = !finished || missed.length || falseAlarms.length || summary.appCodeChanged || summary.lookedAtAnswers || lostScreenshots.length || unexpectedFiles.length ? 1 : 0;
