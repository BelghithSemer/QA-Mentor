// The experiments. Each one has controls and a function that turns their values into a scene and a sentence.
const LABS = (() => {
  const money = (n) => '$' + n.toFixed(2), yes = (b) => (b ? 'yes' : 'no');
  return {
    risk: {
      controls: [{ id: 'likely', label: 'Likely to break', type: 'range', min: 1, max: 3, value: 2, show: (v) => ['', 'Hardly', 'Sometimes', 'Often'][v] },
        { id: 'harm', label: 'Damage if it breaks', type: 'range', min: 1, max: 3, value: 3, show: (v) => ['', 'Small', 'Annoying', 'Serious'][v] }],
      run({ likely, harm }) {
        const row = (h) => [1, 2, 3].map((l) => { const n = l * h, here = l === likely && h === harm; return (here ? '?' : '') + ['', 'Later', 'Later', 'Next', 'Next', '', 'First', '', '', 'First'][n]; }).join(',');
        const n = likely * harm;
        return { scene: `-*; b=board(*Damage,*Hardly,*Sometimes,*Often|Serious,${row(3)}|Annoying,${row(2)}|Small,${row(1)}) 5,4.2 How likely it is to break`,
          say: n >= 6 ? 'Test this first, with many cases: normal use, limits and errors.' : n >= 3 ? 'Test this next: the normal use and the most likely errors.' : 'A quick look is enough. Spend your time on something else.' };
      },
    },
    boundary: {
      controls: [{ id: 'total', label: 'Order total', type: 'range', min: 4900, max: 5100, step: 1, value: 4950, show: (v) => money(v / 100) },
        { id: 'below', label: '$49.99', type: 'button', set: { total: 4999 } }, { id: 'at', label: '$50.00', type: 'button', set: { total: 5000 } }, { id: 'above', label: '$50.01', type: 'button', set: { total: 5001 } }],
      run({ total }) {
        const rule = total >= 5000, shop = total > 5000, p = (f) => (f ? 'Free' : 'Pays $5');
        return { scene: `-*; m=mia 1.3,3 Mia; t=tiles(${money(total / 100)}) 3.700,4.200 Her order; b=board(*Rule: free from $50,${p(rule)}|*The shop does,${rule === shop ? '+' : '-'}${p(shop)}) 7.2,3.5 ; m>t go; t>b ${rule === shop ? 'ok' : 'bug'}`,
          say: rule === shop ? 'The shop does the right thing here. Keep looking.' : 'Found it. At exactly $50.00 the shop asks for shipping, but the rule says free. One cent more or less, and you would never see it.', tone: rule === shop ? '' : 'good' };
      },
    },
    decision: {
      controls: [{ id: 'member', label: 'Member', type: 'toggle' }, { id: 'big', label: 'From $50', type: 'toggle' }, { id: 'abroad', label: 'Abroad', type: 'toggle' }],
      memory: () => ({ seen: new Set() }),
      run({ member, big, abroad }, memo) {
        memo.seen.add(`${member}${big}${abroad}`);
        const free = (member || big) && !abroad, shop = member && big ? true : free, p = (f) => (f ? 'Free' : 'Pays');
        const good = free === shop, n = memo.seen.size;
        return { scene: `-*; b=board(*Member,*From $50,*Abroad|${yes(member)},${yes(big)},${yes(abroad)}) 3.4,3 ; r=board(*Expected,*Shop|${p(free)},${good ? '+' : '-'}${p(shop)}) 7.4,4.700 ; b>r ${good ? 'ok' : 'bug'}; # Mixes tried=${n} of 8${n === 8 ? '+' : ''}`,
          say: good ? (n === 8 ? 'You tried every mix. One of them was wrong.' : 'This mix is right. The rule here: orders abroad always pay.') : 'Found it. A member with a big order abroad gets free shipping, but orders abroad must pay. Each rule alone was right.', tone: good ? '' : 'good' };
      },
    },
    coverage: {
      controls: [{ id: 'a', label: 'Order of $60', type: 'toggle', on: true }, { id: 'b', label: 'Member, $20', type: 'toggle' }, { id: 'c', label: 'Guest, $20', type: 'toggle' }],
      run({ a, b, c }) {
        const ran = [a || b || c, a, b || c, b, c], n = ran.filter(Boolean).length, line = ['if total is 50 or more', '   shipping is 0', 'else if member', '   shipping is 0', 'else shipping is 5'];
        return { scene: `-*; b=board(*Line,*Ran?|${line.map((t, i) => `${t},${ran[i] ? '+Yes' : 'No'}`).join('|')}) 5.2,4.5 ; # Coverage=${n} of 5${n === 5 ? '+' : '!'}`,
          say: n === 5 ? 'Every line ran. Still, nobody tried exactly $50. Full coverage does not mean that every case was tested.' : n ? 'Some lines never ran. A mistake there would stay hidden.' : 'No tests, no coverage.' };
      },
    },
    pyramid: {
      controls: [{ id: 'unit', label: 'Unit tests (0.01 s each)', type: 'range', min: 0, max: 500, step: 10, value: 50 }, { id: 'mid', label: 'Integration tests (0.5 s each)', type: 'range', min: 0, max: 100, step: 5, value: 10 }, { id: 'top', label: 'End-to-end tests (10 s each)', type: 'range', min: 0, max: 100, step: 1, value: 60 }],
      run({ unit, mid, top }) {
        const s = Math.round(unit * 0.01 + mid * 0.5 + top * 10), t = (x) => (x < 60 ? `${Math.round(x)} s` : `${Math.floor(x / 60)} min ${Math.round(x) % 60} s`), good = unit >= mid && mid >= top;
        return { scene: `-*; ${globalThis.innerWidth < 640 ? '' : `p=pyramid(${good ? 3 : 'ice'}) 3.3,5.200 ; `}b=board(*Kind,*Tests,*Time|End-to-end,${top},${t(top * 10)}|Integration,${mid},${t(mid * 0.5)}|Unit,${unit},${t(unit * 0.01)}) 6.700,2.200 ; # Wait after each change=${t(s)}${s > 180 ? '!' : '+'}`,
          say: s > 180 ? 'You would wait too long after each change. Which end-to-end tests could be small tests?' : top === 0 ? 'Very fast. But no test shows that a customer can really order.' : 'Short enough to run after each change.' };
      },
    },
    flaky: {
      controls: [{ id: 'go', label: 'Run the test', type: 'button', act: true }, { id: 'wait', label: 'Wait for the page, not the clock', type: 'toggle' }],
      memory: () => ({ runs: [], slow: [0.5, 0.7, 2.1, 0.6, 1.4, 0.4, 0.8, 1.9] }),
      run({ wait }, memo, act) {
        if (act) { const s = memo.slow[memo.runs.length % 8], n = memo.runs.length; memo.runs.push({ n: n + 1, s, ok: wait || s <= 1 }); }
        const last = memo.runs.at(-1), show = memo.runs.slice(-5);
        return { scene: `-*; r=robot 1.500,2.800 ${wait ? 'Waits for the text' : 'Looks after 1 s'}; t=tiles(${show.length ? show.map((x) => `run ${x.n}${x.ok ? '+' : '-'}`).join('|') : 'no runs yet'}) 5.600,4.200 Results; r>t ${last && !last.ok ? 'bad' : 'go'}`,
          say: !last ? 'Press "Run the test" a few times.' : `Run ${last.n}: the page needed ${last.s} s. ` + (last.ok ? 'The test passed.' : 'The test looked too early and failed. The app was fine.') };
      },
    },
    load: {
      controls: [{ id: 'users', label: 'Visitors per minute', type: 'range', min: 50, max: 1000, step: 50, value: 100 }],
      run({ users }) {
        const busy = users / 1000, wait = busy >= 1 ? null : 0.2 / (1 - busy), bad = busy > 0.85;
        return { scene: `-*; c=crowd(${Math.max(1, Math.round(busy * 8))}) 1.9,3 Visitors; s=server 4.700,4.400 Server; g=gauge(${busy * 100}) 7.700,3 How busy; c>s go; s>g ${bad ? 'bad' : 'go'}; ${bad ? 's !bad; ' : ''}# Average wait=${wait ? wait.toFixed(1) + ' s' : 'No answer'}${bad ? '!' : '+'}`,
          say: !wait ? 'The server gets as much work as it can do. The line only grows, and people see errors.' : bad ? 'The last few visitors make a big difference. This is the edge that a load test looks for.' : 'Almost no difference. The danger is that it looks like this until shortly before the end.' };
      },
    },
  };
})();
