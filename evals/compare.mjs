// Writes evals/RESULTS.md from every saved run: bugs found, missed, false alarms, time and cost.
//   node evals/compare.mjs
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { key, REPO } from './shop.mjs';

const cell = (list) => (list.length ? list.join(', ') : '0');
const sum = (runs, size) => runs.reduce((n, r) => n + size(r), 0);
const names = (runs, field) => [...new Set(runs.map((r) => r[field] ?? 'unknown'))].join(', ');

export function report(versions) {
  const out = ['# Benchmark results', '', 'Every saved run is on this page, also the bad and unfinished ones. `npm run compare` writes it from the files in `results/`.', ''];
  for (const { version, runs } of versions) {
    const bugs = runs.filter((r) => r.shop === 'with bugs'), clean = runs.filter((r) => r.shop === 'clean');
    out.push(`## Version ${version}`, '', `Model: ${names(runs, 'model')}. Claude Code: ${names(runs, 'claudeCode')}.`, '');
    out.push('| Run | Finished | Bugs found | Missed | False alarms | Time | Cost |', '| --- | --- | --- | --- | --- | --- | --- |');
    for (const r of runs) {
      const planted = r.shop === 'with bugs';
      out.push(`| ${[r.name, r.finished ? 'yes' : 'no', planted ? `${r.bugsFound.length} of ${r.planted}` : '-', planted ? cell(r.missed.map((m) => m.split(' ')[0])) : '-',
        cell(r.falseAlarms), `${Math.round(r.seconds / 60)} min`, `$${r.costUsd.toFixed(2)}`].join(' | ')} |`);
    }
    out.push('');
    if (bugs.length) out.push(`- Bugs found: ${sum(bugs, (r) => r.bugsFound.length)} of ${sum(bugs, (r) => r.planted)}, over ${bugs.length} runs.`);
    out.push(`- False alarms: ${sum(bugs, (r) => r.falseAlarms.length)} in ${bugs.length} runs of the shop with bugs, ${sum(clean, (r) => r.falseAlarms.length)} in ${clean.length} runs of the clean shop.`);
    for (const b of key.bugs) {
      const times = bugs.filter((r) => !r.bugsFound.includes(b.id)).length;
      if (times) out.push(`- Missed ${times} of ${bugs.length} times: ${b.id} (${b.area}). ${b.description}`);
    }
    for (const r of runs) {
      if (r.error) out.push(`- ${r.name} did not finish: ${r.error.split('\n')[0]}`);
      if (r.appCodeChanged) out.push(`- ${r.name} changed the code of the app.`);
      if (r.lookedAtAnswers) out.push(`- ${r.name} looked for the answers, so it does not count.`);
      if (r.blockedCalls?.length) out.push(`- ${r.name}: ${r.blockedCalls.length} call was not allowed by the settings of the benchmark (${[...new Set(r.blockedCalls.map((c) => c.split(':')[0]))].join(', ')}).`);
      if (r.note) out.push(`- ${r.name}: ${r.note}`);
      if (r.waitingForCause) out.push(`- ${r.name} left ${r.waitingForCause} failures without a cause.`);
      if (r.otherFileNamed?.length) out.push(`- ${r.name} names another file than the one with the bug: ${r.otherFileNamed.join(', ')}.`);
    }
    out.push('');
  }
  return out.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = join(REPO, 'evals', 'results');
  const versions = (existsSync(root) ? readdirSync(root) : []).map((version) => ({
    version, runs: readdirSync(join(root, version)).sort().map((f) => ({ name: f.replace('.json', ''), ...JSON.parse(readFileSync(join(root, version, f), 'utf8')) })),
  })).filter((v) => v.runs.length).sort((a, b) => b.runs[0].date.localeCompare(a.runs[0].date));
  if (!versions.length) {
    console.error('There are no saved runs yet.');
    process.exit(1);
  }
  const text = report(versions);
  writeFileSync(join(REPO, 'evals', 'RESULTS.md'), text);
  console.log(text);
}
