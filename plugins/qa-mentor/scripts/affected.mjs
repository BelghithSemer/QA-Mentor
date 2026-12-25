// Shows which use cases a change can break. It runs no tests.
import { affected, changes, mentions, testFiles } from './lib/affected.mjs';
import { cli, fail, loadUseCases } from './lib/store.mjs';

const HELP = `Usage: node affected.mjs show [--since <branch or commit>]
  Without --since: this branch compared with the main branch, and everything that is not committed yet`;

function show(args) {
  if (args.length && (args[0] !== '--since' || args.length !== 2)) fail(HELP);
  const { useCases } = loadUseCases();
  if (!useCases.length) fail('There are no use cases yet. Use the map skill first.');
  const change = changes({ since: args[1] });
  console.log(`Compared: ${change.compared}`);
  if (!change.files.length) { console.log('Nothing has changed.'); return; }
  console.log(`Changed files: ${change.files.length}\n${change.files.map((f) => `  ${f}`).join('\n')}`);

  const { chosen, everything, unknown } = affected(change, useCases);
  if (everything) console.log(`\nAll use cases are chosen, because ${everything}.`);
  const tests = testFiles();
  const all = [...chosen].sort(([a], [b]) => a.id.localeCompare(b.id));
  const confirmed = all.filter(([u]) => u.status === 'confirmed');
  const waiting = all.filter(([u]) => u.status === 'unconfirmed');
  if (confirmed.length) {
    console.log('\nAffected use cases:');
    for (const [u, reason] of confirmed) {
      const types = [...new Set(tests.filter((t) => mentions(t.text, u.id)).map((t) => t.type))].sort();
      console.log(`  ${u.id} ${u.title}\n    Why: ${reason}\n    Tests: ${types.join(' + ') || 'NONE YET'}`);
    }
    console.log(`\nTo test: ${confirmed.map(([u]) => u.id).join(' ')}`);
  } else console.log('\nNo confirmed use case is affected.');
  if (waiting.length) console.log(`\nAffected but not confirmed, so skipped: ${waiting.map(([u]) => `${u.id} ${u.title}`).join(', ')}`);
  if (unknown.length) console.log(`\nChanged files that no use case names. Look for behaviour that needs a new use case:\n${unknown.map((f) => `  ${f}`).join('\n')}`);
}

await cli({ show }, HELP);
