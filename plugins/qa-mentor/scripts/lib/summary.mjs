// One place that decides what "working" means, so the terminal and the dashboard always agree.

/** The state of each use case and feature. Never says "working" for something that was not tested. */
export function summarize(useCases, results, pending) {
  const states = useCases.filter((u) => u.status !== 'rejected').map((u) => {
    const mine = results.filter((r) => r.useCaseId === u.id);
    const problems = [...mine.filter((r) => r.result === 'failed'), ...pending.filter((p) => p.useCaseId === u.id)];
    let state = 'working';
    if (u.status !== 'confirmed') state = 'unconfirmed';
    else if (problems.some((r) => r.cause === 'app-bug')) state = 'broken';
    else if (problems.length) state = 'unclear';
    else if (!mine.length) state = 'untested';
    return { id: u.id, title: u.title, feature: u.feature, state, problems, types: [...new Set(mine.map((r) => r.type))].sort() };
  });

  const features = [...new Set(states.map((u) => u.feature))].map((name) => {
    const list = states.filter((u) => u.feature === name);
    // The worst state wins. A feature with an unconfirmed use case is not fully tested.
    const state = ['broken', 'unclear'].find((s) => list.some((u) => u.state === s))
      ?? (list.every((u) => u.state === 'working') ? 'working' : 'untested');
    return { name, state, useCases: list };
  });
  const count = (state) => features.filter((f) => f.state === state).length;
  return { features, counts: { working: count('working'), broken: count('broken'), unclear: count('unclear'), untested: count('untested') } };
}
