// Draws the animated scenes. A scene is written as short text, see README.md in this folder.
const Scene = (() => {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // ---------- Isometric drawing: +x goes right and down, +y goes left and down, +z goes up ----------
  const P = (x, y, z = 0) => `${(x - y).toFixed(1)},${((x + y) / 2 - z).toFixed(1)}`;
  const poly = (cls, ...pts) => `<polygon class="${cls}" points="${pts.join(' ')}"/>`;
  const box = (x, y, z, w, d, h, c) => `<g style="--c:var(--${c})">` +
    poly('l', P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)) +
    poly('r', P(x + w, y + d, z), P(x + w, y, z), P(x + w, y, z + h), P(x + w, y + d, z + h)) +
    poly('t', P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)) + '</g>';
  // Anything drawn inside is laid flat on the left or right side of a box.
  const onLeft = (x, y, z, inner) => `<g transform="matrix(1,.5,0,1,${P(x, y, z)})">${inner}</g>`;
  const onRight = (x, y, z, inner) => `<g transform="matrix(1,-.5,0,1,${P(x, y, z)})">${inner}</g>`;
  const rect = (x, y, w, h, c, r = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="var(--${c})"/>`;
  const shadow = (rx = 52, ry = 26) => `<ellipse class="shadow" rx="${rx}" ry="${ry}"/>`;

  const ICON = {
    ok: '<path class="stroke" d="M-7 0l5 5 9-10"/>',
    bad: '<path class="stroke" d="M-6-6L6 6M6-6L-6 6"/>',
    ask: '<path class="stroke" d="M-4.500-4a4.500 4.500 0 1 1 6.500 4c-1.500.8-2 1.600-2 3M0 7.500v.1"/>',
    look: '<circle class="stroke" cx="-1.500" cy="-1.500" r="5"/><path class="stroke" d="M2.500 2.500L7 7"/>',
  };

  // ---------- What a page in the app can show ----------
  const bar = (y, w, c = 'grey') => rect(12, y, w, 6, c, 3);
  const SCREEN = {
    shop: rect(12, 22, 22, 26, 'coral') + rect(39, 22, 22, 26, 'blue') + rect(66, 22, 22, 26, 'mint') + bar(55, 22) + rect(39, 55, 22, 6, 'grey', 3) + rect(66, 55, 22, 6, 'grey', 3),
    cart: rect(12, 22, 14, 14, 'coral') + rect(32, 26, 40, 6, 'grey', 3) + rect(12, 41, 14, 14, 'blue') + rect(32, 45, 32, 6, 'grey', 3) + rect(48, 62, 40, 13, 'blue', 4),
    form: bar(20, 26) + rect(12, 29, 76, 11, 'field') + bar(45, 34) + rect(12, 54, 76, 11, 'field') + rect(60, 69, 28, 9, 'blue', 3),
    login: '<circle cx="50" cy="30" r="8" fill="var(--grey)"/>' + rect(22, 43, 56, 9, 'field') + rect(22, 55, 56, 9, 'field') + rect(22, 68, 56, 9, 'blue', 3),
    list: [0, 1, 2, 3].map((i) => rect(12, 21 + i * 14, 9, 9, ['coral', 'blue', 'mint', 'coral'][i]) + rect(27, 23 + i * 14, 58 - i * 8, 5, 'grey', 3)).join(''),
    ok: '<circle cx="50" cy="42" r="17" fill="var(--good)"/><path d="M42 42l6 6 11-12" fill="none" stroke="#fff" stroke-width="4"/>' + rect(28, 66, 44, 6, 'grey', 3),
    err: '<path d="M50 24l20 34H30z" fill="var(--bad)" stroke="var(--bad)" stroke-width="4" stroke-linejoin="round"/><path d="M50 35v11M50 52v.2" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' + rect(28, 66, 44, 6, 'grey', 3),
    load: '<circle cx="50" cy="45" r="14" fill="none" stroke="var(--grey)" stroke-width="5"/><path d="M50 31a14 14 0 0 1 14 14" fill="none" stroke="var(--blue)" stroke-width="5"/>',
    blank: '',
    wide: rect(12, 22, 120, 14, 'coral') + rect(12, 42, 110, 6, 'grey', 3) + rect(82, 56, 40, 14, 'blue', 4),
    admin: rect(12, 21, 18, 55, 'dark') + rect(36, 21, 52, 12, 'field') + rect(36, 39, 24, 34, 'coral') + rect(64, 39, 24, 34, 'mint'),
    bars: rect(16, 52, 12, 22, 'blue') + rect(34, 40, 12, 34, 'blue') + rect(52, 30, 12, 44, 'blue') + rect(70, 24, 12, 50, 'coral'),
  };

  const person = ({ skin, hair, top, leg = 'dark', extra = '', long = false }) => shadow(34, 16) +
    `<g class="o" style="--h:var(--${hair})">
      ${long ? `<path d="M-19-96c-4 18-5 32-2 40h42c3-8 2-22-2-40z" fill="var(--h)"/>` : ''}
      <path d="M-13-34h11v33h-13zM2-34h11l2 33H2z" fill="var(--${leg})"/>
      <path d="M-17-1h15v5h-17zM2-1h15l2 5H2z" fill="var(--ink0)"/>
      <path d="M-15-66q15-7 30 0l9 26-8 4-3-7v13h-26v-13l-3 7-8-4z" fill="var(--${top})"/>
      <circle cx="-21" cy="-37" r="4.500" fill="var(--${skin})"/><circle cx="21" cy="-37" r="4.500" fill="var(--${skin})"/>
      <rect x="-15" y="-101" width="30" height="33" rx="14" fill="var(--${skin})"/>
      <path d="M-17-84c-3-20 6-27 17-27s20 7 17 27c-3-8-6-11-11-12-8 3-17 3-20 2-2 3-3 6-3 10z" fill="var(--h)"/>
      <path d="M-6-83v3M6-83v3" stroke="var(--ink0)" stroke-width="3"/><path d="M-4-75q4 3 8 0" fill="none"/>
      ${extra}</g>`;

  const slab = (w, h, content, face = 'paper', frame = 'blue') => shadow(w * 0.62, w * 0.3) +
    box(-w / 2 - 4, -13, 0, w + 8, 26, 6, 'concrete') + box(-w / 2, -5, 6, w, 10, h, face) +
    onLeft(-w / 2, 5, h + 6, (frame ? rect(1, 1, w - 2, 12, frame, 0) + [8, 16, 24].map((x) => `<circle cx="${x}" cy="7" r="2.200" fill="#fff"/>`).join('') : '') + content);

  const S = {
    mia: () => person({ skin: 'skin1', hair: 'hair1', top: 'coral', long: true }),
    noor: () => person({ skin: 'skin2', hair: 'hair2', top: 'blue', extra: '<path d="M-17-34l34 0 4-19h-34z" fill="var(--concrete)"/>' }),
    tess: () => person({ skin: 'skin3', hair: 'hair1', top: 'mint', long: true, extra: '<path d="M-19-93h38q0-20-19-20t-19 20z" fill="var(--paper)"/><path d="M-22-93h44" stroke-width="4"/><path d="M9-60h18v24H9z" fill="var(--paper)"/><path d="M13-53h10M13-47h10M13-41h6"/>' }),
    max: () => person({ skin: 'skin1', hair: 'hair3', top: 'mint' }),
    boss: () => person({ skin: 'skin3', hair: 'hair2', top: 'dark', leg: 'grey', extra: '<path d="M-4-68h8l-2 6 3 14-5 6-5-6 3-14z" fill="var(--coral)"/>' }),
    thief: () => person({ skin: 'skin2', hair: 'dark', top: 'dark', extra: '<path d="M-16-90h32v13h-32z" fill="var(--ink0)"/><path d="M-6-84v2M6-84v2" stroke="#fff" stroke-width="4"/>' }),
    crowd: (n) => {
      const spots = [[0, -26], [-44, -12], [44, -12], [-22, 2], [22, 2], [-62, 16], [62, 16], [0, 24]].slice(0, Number(n) || 5).sort((a, b) => a[1] - b[1]);
      const who = [S.mia, S.max, S.noor, S.boss, S.tess];
      return spots.map(([x, y], i) => `<g transform="translate(${x},${y}) scale(.68)">${who[i % who.length]()}</g>`).join('');
    },
    robot: () => shadow(38, 18) + box(-20, -14, 0, 14, 28, 10, 'dark') + box(6, -14, 0, 14, 28, 10, 'dark') + box(-24, -16, 10, 48, 32, 40, 'blue') +
      onLeft(-24, 16, 50, rect(11, 10, 26, 18, 'paper') + '<path class="stroke" d="M16 19l5 5 10-10" style="stroke:var(--good)"/>') +
      box(-19, -14, 54, 38, 28, 28, 'paper') + onLeft(-19, 14, 82, rect(5, 7, 28, 13, 'ink0', 6) + '<circle cx="13" cy="13.500" r="3" fill="var(--sun)"/><circle cx="25" cy="13.500" r="3" fill="var(--sun)"/>') +
      '<path class="line" d="M0-82v-14"/><circle class="o1" cy="-99" r="5" fill="var(--coral)"/>',
    page: (a) => slab(100, 80, `<svg width="99" height="80" overflow="hidden">${SCREEN[a] ?? SCREEN.shop}</svg>`),
    phone: (a) => slab(56, 88, `<svg width="55" height="88" overflow="hidden"><g transform="translate(-1,6) scale(.57,.9)">${a === 'wide' ? '<g transform="scale(1.75,1.1)">' + SCREEN.wide + '</g>' : SCREEN[a] ?? SCREEN.shop}</g></svg>`),
    code: (a) => slab(100, 80, [[12, 40], [20, 52], [28, 34], [28, 46], [20, 24], [12, 30]].map(([x, w], i) =>
      (String(i + 1) === a ? rect(6, 17 + i * 10, 88, 10, 'bad', 2) : '') + rect(x, 20 + i * 10, w, 4, String(i + 1) === a ? 'paper' : ['sun', 'mint', 'coral', 'paper', 'mint', 'sun'][i], 2)).join(''), 'dark', 'ink0'),
    doc: (a) => slab(66, 86, rect(10, 10, 30, 6, 'ink0', 2) + [0, 1, 2, 3].map((i) => `<rect x="10" y="${24 + i * 14}" width="9" height="9" rx="2" fill="none" stroke="var(--ink0)" stroke-width="1.500"/>` +
      (i < (a === '' ? 0 : Number(a)) ? `<path d="M12 ${28 + i * 14}l3 3 6-7" fill="none" stroke="var(--good)" stroke-width="3"/>` : '') + rect(25, 26 + i * 14, 30 - (i % 2) * 8, 5, 'grey', 2)).join(''), 'paper', ''),
    server: () => shadow(60, 28) + [-34, 4].map((x) => box(x, -20, 0, 34, 40, 84, 'dark') + onLeft(x, 20, 84, [8, 24, 40, 56].map((y) => rect(4, y, 26, 11, 'ink0') + `<circle cx="10" cy="${y + 5.500}" r="2.500" fill="var(--mint)"/>` + rect(16, y + 4, 11, 3, 'grey', 1)).join(''))).join(''),
    db: () => shadow(54, 26) + `<g class="o1">${[0, 24, 48].map((z) => `<path d="M-42 ${-z}v-20a42 20 0 0 1 84 0v20a42 20 0 0 1-84 0z" fill="var(--concrete)"/><path d="M-42 ${-z}v-20a42 20 0 0 0 84 0v20a42 20 0 0 1-84 0z" fill="var(--paper)"/><circle cx="-24" cy="${-z + 5}" r="3" fill="var(--blue)"/>`).join('')}<ellipse cy="-68" rx="42" ry="20" fill="var(--paper)"/><ellipse cy="-68" rx="26" ry="11" fill="var(--blue)"/></g>`,
    mail: () => shadow(34, 16) + box(-5, -5, 0, 10, 10, 34, 'concrete') + box(-34, -16, 34, 68, 32, 42, 'coral') + onLeft(-34, 16, 76, rect(12, 9, 44, 26, 'paper') + '<path d="M12 10l22 14 22-14" fill="none" stroke="var(--ink0)" stroke-width="2"/>') + '<path class="line" d="M42-62v-26"/><path class="o1" d="M42-88h18v11H42z" fill="var(--sun)"/>',
    pay: () => shadow(46, 22) + box(-26, -20, 0, 52, 40, 62, 'dark') + onLeft(-26, 20, 62, rect(8, 7, 36, 16, 'mint') + [0, 1, 2].map((r) => [0, 1, 2].map((c) => rect(9 + c * 12, 29 + r * 10, 9, 7, 'paper', 1)).join('')).join('')) + '<path class="o1" d="M-12-74l28 14v-30l-28-14z" fill="var(--blue)"/><path d="M-12-91l28 14" stroke="var(--sun)" stroke-width="6"/>',
    shop: () => shadow(86, 40) + box(-46, -36, 0, 92, 72, 62, 'paper') +
      onLeft(-46, 36, 62, rect(10, 26, 30, 24, 'field') + rect(54, 22, 26, 40, 'blue') + '<circle cx="75" cy="44" r="2" fill="#fff"/>') +
      onRight(46, 36, 62, rect(14, 24, 44, 24, 'field')) +
      `<g class="o1">${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M${P(-50 + i * 16.500, 36, 66)} L${P(-50 + (i + 1) * 16.500, 36, 66)} L${P(-50 + (i + 1) * 16.500, 54, 48)} L${P(-50 + i * 16.500, 54, 48)}z" fill="var(--${i % 2 ? 'paper' : 'coral'})"/>`).join('')}</g>` + box(-50, -40, 62, 100, 80, 7, 'concrete'),
    parcel: () => shadow(44, 22) + box(-28, -28, 0, 56, 56, 42, 'box') + onLeft(-28, 28, 42, rect(22, 0, 12, 42, 'paper', 0) + rect(38, 24, 13, 11, 'paper', 1)) + poly('flat', P(-6, -28, 42), P(6, -28, 42), P(6, 28, 42), P(-6, 28, 42)),
    bug: () => shadow(44, 18) + `<g class="o1" transform="translate(0,-26)"><path class="line" d="M-28-10l-18-10M-32 4h-20M-28 16l-16 12M28-10l18-10M32 4h20M28 16l16 12M-8-32q-4-14-14-16M8-32q4-14 14-16"/>
      <circle cy="-24" r="14" fill="var(--ink0)"/><ellipse rx="33" ry="28" fill="var(--bad)"/><path class="line" d="M0-28v56"/><circle cx="-14" cy="-8" r="6" fill="var(--ink0)"/><circle cx="15" cy="-6" r="6" fill="var(--ink0)"/><circle cx="-12" cy="12" r="5" fill="var(--ink0)"/><circle cx="13" cy="13" r="5" fill="var(--ink0)"/><circle cx="-5" cy="-28" r="3" fill="#fff"/><circle cx="5" cy="-28" r="3" fill="#fff"/></g>`,
    gate: (a) => shadow(62, 24) + box(-52, -9, 0, 18, 18, 54, 'dark') + `<g class="o1" transform="translate(-42,-62) rotate(${a === 'open' ? -48 : 26.600})">${[0, 1, 2, 3, 4].map((i) => `<rect x="${i * 21}" y="-6" width="21" height="12" fill="var(--${i % 2 ? 'paper' : a === 'open' ? 'good' : 'bad'})"/>`).join('')}</g><circle class="o1" cx="-42" cy="-62" r="8" fill="var(--sun)"/>`,
    lock: (a) => shadow(40, 18) + `<g class="o1"><path d="M-20-50v-20a20 20 0 0 1 40 0${a === 'open' ? 'v4' : 'v20'}" fill="none" stroke="var(--ink0)" stroke-width="15"/><path d="M-20-50v-20a20 20 0 0 1 40 0${a === 'open' ? 'v4' : 'v20'}" fill="none" stroke="var(--concrete)" stroke-width="10"/><rect x="-35" y="-52" width="70" height="52" rx="8" fill="var(--${a === 'open' ? 'coral' : 'mint'})"/><circle cy="-30" r="7" fill="var(--ink0)"/><path d="M0-28v13" stroke="var(--ink0)" stroke-width="6"/></g>`,
    clock: (a) => { const n = Number(a) || 0; return shadow(34, 16) + box(-6, -6, 0, 12, 12, 34, 'concrete') + `<g class="o1"><circle cy="-68" r="35" fill="var(--paper)"/><path class="line" d="M0-98v6M0-44v6M-30-68h6M24-68h6"/><g transform="translate(0,-68)"><path d="M0 0V-24A24 24 0 ${n > 6 ? 1 : 0} 1 ${(24 * Math.sin(n * Math.PI / 6)).toFixed(1)} ${(-24 * Math.cos(n * Math.PI / 6)).toFixed(1)}z" fill="var(--coral)" stroke="none"/><path class="line" stroke-width="4" d="M0-22V0"/><g transform="rotate(${n * 30})"><path class="line" d="M0 0v-20"/></g></g></g>`; },
    light: (a) => shadow(30, 14) + box(-6, -6, 0, 12, 12, 30, 'concrete') + box(-20, -14, 30, 40, 28, 74, 'dark') + onLeft(-20, 14, 104, `<circle cx="20" cy="20" r="12" fill="var(--${a === 'red' ? 'bad' : 'ink0'})"/><circle cx="20" cy="52" r="12" fill="var(--${a === 'green' ? 'good' : 'ink0'})"/>` + (a === 'red' ? '<path d="M15 15l10 10M25 15l-10 10" stroke="#fff" stroke-width="3"/>' : a === 'green' ? '<path d="M14 52l4 5 8-10" stroke="#fff" stroke-width="3" fill="none"/>' : '')),
    gauge: (a) => { const v = Math.max(0, Math.min(100, Number(a) || 0)); return shadow(44, 20) + box(-6, -6, 0, 12, 12, 28, 'concrete') + `<g class="o1" transform="translate(0,-36)"><path d="M-52 0a52 52 0 0 1 104 0z" fill="var(--paper)"/>${[['good', 180, 120], ['sun', 120, 60], ['bad', 60, 0]].map(([c, f, t]) => { const q = (d, r) => `${(r * Math.cos(d * Math.PI / 180)).toFixed(1)} ${(-r * Math.sin(d * Math.PI / 180)).toFixed(1)}`; return `<path d="M${q(f, 45)}A45 45 0 0 1 ${q(t, 45)}L${q(t, 32)}A32 32 0 0 0 ${q(f, 32)}z" fill="var(--${c})" stroke-width="1.500"/>`; }).join('')}<g class="needle" style="transform:rotate(${v * 1.8 - 90}deg)"><path d="M-4 0L0-38 4 0z" fill="var(--ink0)"/></g><circle r="6" fill="var(--ink0)"/></g>`; },
    cloud: () => shadow(58, 20) + '<path class="o1" d="M-46-18a24 24 0 0 1 4-47 34 34 0 0 1 64-9 28 28 0 0 1 24 56z" fill="var(--paper)"/><path d="M-30-30h58" stroke="var(--field)" stroke-width="7" stroke-linecap="round"/>',
    cube: (a) => shadow(36, 17) + box(-22, -22, 0, 44, 44, 44, a || 'blue') + onLeft(-22, 22, 44, '<circle cx="22" cy="22" r="8" fill="none" stroke="var(--paper)" stroke-width="4"/>'),
    // Two parts that should fit together.
    joint: (a) => shadow(66, 30) + box(-52, -20, 0, 46, 40, 40, 'blue') + (a === 'bad' ? box(16, -20, 0, 46, 40, 40, 'coral') + box(-6, -7, 26, 10, 14, 10, 'sun') + box(6, -7, 4, 10, 14, 10, 'sun') : box(-6, -7, 14, 10, 14, 12, 'sun') + box(4, -20, 0, 46, 40, 40, 'coral')),
    belt: () => shadow(120, 54) + box(-110, -24, 0, 220, 48, 24, 'dark') + poly('flat rub', P(-104, -18, 24), P(104, -18, 24), P(104, 18, 24), P(-104, 18, 24)) + onLeft(-110, 24, 24, [14, 46, 78, 110, 142, 174, 206].map((x) => `<circle cx="${x}" cy="12" r="6" fill="var(--concrete)"/>`).join('')),
    pyramid: (a) => {
      const names = ['Unit', 'Integration', 'End-to-end'], cols = ['blue', 'mint', 'coral'];
      const size = a === 'ice' ? [104, 134, 164] : [190, 138, 86], rise = a === 'ice' ? 66 : 44, n = a === 'ice' ? 3 : Number(a) || 3;
      return shadow(130, 62) + size.slice(0, n).map((w, i) => box(-w / 2, -w / 2, i * rise, w, w, rise - 2, cols[i]) +
        onLeft(-w / 2, w / 2, i * rise + rise - 2, `<text x="${w / 2}" y="${rise === 44 ? 27 : 43}" text-anchor="middle" class="face"${w < 110 ? ' style="font-size:15px"' : ''}>${names[i]}</text>`)).join('');
    },
    // tiles(119-|120?|121+): blocks in a row. The last sign is the state.
    tiles: (a) => {
      const t = a.split('|'), w = Math.max(56, ...t.map((s) => s.length * 10 + 10)), x0 = -(t.length * (w + 6)) / 2;
      return t.map((s, i) => {
        const m = s.slice(-1), c = { '+': 'good', '-': 'bad', '?': 'sun' }[m], label = c ? s.slice(0, -1) : s, x = x0 + i * (w + 6);
        return box(x, -26, 0, w, 52, 44, c || 'paper') + onLeft(x, 26, 44, `<text x="${w / 2}" y="29" text-anchor="middle" class="face${c && c !== 'sun' ? ' inv' : ''}">${esc(label)}</text>`) +
          (c && c !== 'sun' ? `<g transform="translate(${P(x + w / 2, 0, 44)}) scale(1.300,1)">${c === 'good' ? ICON.ok : ICON.bad}</g>` : '');
      }).join('');
    },
    // board(*Head,*Head|cell,+good cell|cell,-bad cell): a sign with a small table.
    board: (a) => {
      const { rows, cw, w, h } = boardSize(a);
      let y = -h - 26;
      const out = [`<path class="line" stroke-width="7" d="M${-w / 3}-28V2M${w / 3}-28V2"/>`, `<rect class="o1" x="${-w / 2}" y="${y}" width="${w}" height="${h}" rx="10" fill="var(--paper)"/>`];
      y += 8;
      rows.forEach((r, ri) => {
        let x = -w / 2 + 8;
        r.forEach((cell, ci) => {
          const m = cell[0], sign = '*+-?'.includes(m), label = sign ? cell.slice(1) : cell, cW = r.length === 1 ? w - 16 : cw[ci];
          if ('+-?'.includes(m)) out.push(`<rect x="${x + 2}" y="${y + 2}" width="${cW - 4}" height="26" rx="5" fill="var(--${{ '+': 'good', '-': 'bad', '?': 'sun' }[m]})"/>`);
          if ('+-'.includes(m)) out.push(`<g transform="translate(${x + 15},${y + 15}) scale(.85)">${m === '+' ? ICON.ok : ICON.bad}</g>`);
          out.push(`<text x="${x + ('+-'.includes(m) ? 28 : 10)}" y="${y + 20.500}" class="cell${m === '*' ? ' head' : ''}${'+-'.includes(m) ? ' inv' : ''}">${esc(label)}</text>`);
          x += cW;
        });
        if (ri < rows.length - 1) out.push(`<path d="M${-w / 2 + 12} ${y + 30.500}H${w / 2 - 12}" stroke="var(--field)" stroke-width="1.500"/>`);
        y += 31;
      });
      return shadow(w / 2.4, 14) + out.join('');
    },
  };
  function boardSize(a) {
    const rows = a.split('|').map((r) => r.split(',').map((c) => c.trimEnd()));
    const cw = [];
    rows.forEach((r) => r.length > 1 && r.forEach((c, i) => { cw[i] = Math.max(cw[i] || 0, wide(c.replace(/^[*+?-]/, ''), 17) + ('+-'.includes(c[0]) ? 40 : 22)); }));
    const single = Math.max(0, ...rows.filter((r) => r.length === 1).map((r) => wide(r[0], 17) + 40));
    const sum = cw.reduce((x, y) => x + y, 0);
    if (sum && single > sum) cw[cw.length - 1] += single - sum;
    return { rows, cw, w: Math.max(sum, single) + 16, h: rows.length * 31 + 15 };
  }

  const ruler = document.createElement('canvas').getContext('2d');
  function wide(text, size) { ruler.font = `600 ${size}px Barlow, "Segoe UI", sans-serif`; return ruler.measureText(text).width; }

  // ---------- Reading the scene text ----------
  const split = (text) => text.split(/;(?![^(]*\))/).map((s) => s.trim()).filter(Boolean);
  const empty = () => ({ nodes: new Map(), edges: new Map(), hud: [] });
  function apply(state, text) {
    let m;
    for (const s of split(text)) {
      if (s === '-*') { state.nodes.clear(); state.edges.clear(); state.hud = []; }
      else if (s[0] === '#') state.hud = s.slice(1).split(',').map((p) => { const [name, v = ''] = p.split('='); const c = v.slice(-1); return { name: name.trim(), value: '+!'.includes(c) ? v.slice(0, -1) : v, tone: c === '+' ? 'good' : c === '!' ? 'bad' : '' }; }).filter((x) => x.name);
      else if ((m = s.match(/^-(\w+)>(\w+)$/))) state.edges.delete(`${m[1]}>${m[2]}`);
      else if ((m = s.match(/^-(\w+)$/))) { state.nodes.delete(m[1]); for (const [k, e] of state.edges) if (e.a === m[1] || e.b === m[1]) state.edges.delete(k); }
      else if ((m = s.match(/^(\w+)>(\w+)(?:\s+(\w+))?(?:\s+(.+))?$/))) state.edges.set(`${m[1]}>${m[2]}`, { a: m[1], b: m[2], type: m[3] || 'go', text: m[4] || '' });
      else if ((m = s.match(/^(\w+)=(\w+)(?:\(([^)]*)\))?(?:\s+([\d.]+),([\d.]+))?(?:\s+(.+))?$/)) && S[m[2]]) {
        const old = state.nodes.get(m[1]) || {};
        state.nodes.set(m[1], { kind: m[2], arg: m[3] ?? '', x: m[4] ? +m[4] : old.x, y: m[5] ? +m[5] : old.y, label: m[6] ?? old.label ?? '', mark: old.mark || '' });
      } else if ((m = s.match(/^(\w+)\s+([\d.]+),([\d.]+)$/)) && state.nodes.has(m[1])) state.nodes.set(m[1], { ...state.nodes.get(m[1]), x: +m[2], y: +m[3] });
      else if ((m = s.match(/^(\w+)\s+!(\w*)$/)) && state.nodes.has(m[1])) state.nodes.set(m[1], { ...state.nodes.get(m[1]), mark: m[2] });
      else throw new Error(`Cannot read this part of the scene: ${s}`);
    }
    for (const [k, e] of state.edges) if (!state.nodes.has(e.a) || !state.nodes.has(e.b)) throw new Error(`The line ${k} has no start or end`);
    for (const [k, n] of state.nodes) if (n.x == null) throw new Error(`${k} has no place`);
    return state;
  }

  // ---------- Showing it ----------
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function mount(svg, space = {}) {
    svg.innerHTML = '<g class="camera"><g class="grid"></g><g class="pads"></g><g class="edges"></g><g class="nodes"></g><g class="tags"></g></g>';
    const camera = svg.firstChild, [grid, pads, edges, nodes, tags] = camera.children;
    let last = null, small = null, W = 1000, H = 600, K = 1;

    function fit() {
      const next = svg.clientWidth < 600;
      if (next === small) return false;
      small = next;
      [W, H, K] = small ? [560, 620, 0.8] : [1000, 600, 1];
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      let d = '';
      for (let c = -4000; c < 5000; c += 100) d += `M${c} -700l4000 2000M${c} -700l-4000 2000`;
      grid.innerHTML = `<path d="${d}"/>`;
      return true;
    }
    // Zooms so that the scene fills the space between the numbers and the buttons.
    function aim(state) {
      const cw = svg.clientWidth, ch = svg.clientHeight, unit = Math.min(cw / W, ch / H);
      if (!unit || !state.nodes.size) return;
      let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const n of state.nodes.values()) {
        const p = place(n), b = n.kind === 'board' && boardSize(n.arg), t = n.kind === 'tiles' && n.arg.split('|').length;
        const half = b ? b.w / 2 + 8 : { shop: 116, crowd: 108, belt: 135, pyramid: 190, joint: 75 }[n.kind] || (t ? t * 31 + 40 : 62);
        const up = b ? b.h + 46 : { shop: 125, crowd: 105, pyramid: n.arg === 'ice' ? 284 : 232, person: 118 }[n.kind] || (t ? t * 16 + 65 : 126);
        const label = n.label ? wide(n.label, 17) / 2 + 13 : 0;
        x0 = Math.min(x0, p.x - Math.max(half * p.k, label)); x1 = Math.max(x1, p.x + Math.max(half * p.k, label));
        y0 = Math.min(y0, p.y - up * p.k); y1 = Math.max(y1, p.y + (n.label ? 34 : 14) + ({ pyramid: 112, belt: 74, shop: 46 }[n.kind] || (t ? t * 16 + 20 : 32)) * p.k);
      }
      const top = space.top ?? 66, bottom = space.bottom ?? (small ? 62 : 14), w = (cw - 24) / unit, h = (ch - top - bottom) / unit;
      const z = Math.min(w / (x1 - x0), h / (y1 - y0), small ? 1.25 : 1.6);
      const cy = (H * unit) / 2 + (top - bottom) / 2;
      camera.style.transform = `translate(${W / 2 - (z * (x0 + x1)) / 2}px,${cy / unit - (z * (y0 + y1)) / 2}px) scale(${z})`;
    }
    const place = (n) => {
      let x = (n.x * W) / 10, y = (n.y * H) / 6, k = K;
      if (n.kind === 'board') { const w = boardSize(n.arg).w; k = Math.min(small ? 0.92 : 1.12, (W - 24) / w); x = Math.max((w * k) / 2 + 12, Math.min(W - (w * k) / 2 - 12, x)); }
      if (n.kind === 'pyramid' || n.kind === 'belt') k = small ? 0.95 : 1.15;
      return { x, y, k };
    };
    function keyed(parent, wanted, html, fresh) {
      const have = new Map([...parent.children].map((el) => [el.dataset.id, el]));
      for (const [id, el] of have) if (!wanted.has(id)) el.remove();
      let i = 0;
      for (const [id, n] of wanted) {
        let el = have.get(id);
        if (!el || !el.isConnected) { el = document.createElementNS('http://www.w3.org/2000/svg', 'g'); el.dataset.id = id; el.classList.toggle('new', fresh); }
        const p = place(n), body = html(n, p);
        el.style.transform = `translate(${p.x}px,${p.y}px)`;
        if (el.__body !== body) { el.innerHTML = body; el.__body = body; }
        if (parent.children[i] !== el) parent.insertBefore(el, parent.children[i] || null);
        i++;
      }
    }
    function tag(n, p) {
      let out = '';
      const top = n.kind === 'board' ? -(boardSize(n.arg).h + 26) * p.k : -104 * p.k, side = n.kind === 'board' ? (boardSize(n.arg).w / 2) * p.k : 46 * p.k;
      if (n.label) {
        const size = small ? 17 : 17, w = wide(n.label, size) + 22, below = n.kind === 'board' ? 6 : ({ pyramid: 112, belt: 74, shop: 46, tiles: n.kind === 'tiles' && n.arg.includes('|') ? 56 : 40, page: 32, code: 32, joint: 30 }[n.kind] || 24) * p.k;
        const row = n.kind === 'tiles' && n.arg.includes('|') ? -50 : 0, dx = row || Math.max(w / 2 + 6 - p.x, Math.min(W - w / 2 - 6 - p.x, 0));
        out += `<g transform="translate(${dx},${below})" class="tag"><rect x="${-w / 2}" width="${w}" height="28" rx="6"/><text y="19.500" text-anchor="middle">${esc(n.label)}</text></g>`;
      }
      if (ICON[n.mark]) out += `<g transform="translate(${side},${top})" class="mark ${n.mark}"><g class="pop"><circle r="17"/>${ICON[n.mark]}</g></g>`;
      return out;
    }
    function line([key, e], state) {
      const na = state.nodes.get(e.a), nb = state.nodes.get(e.b), a = place(na), b = place(nb);
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const gap = (n, k) => { const [rx, ry] = { board: n.kind === 'board' ? [boardSize(n.arg).w / 2 + 8, 30] : 0, shop: [98, 52], pyramid: [120, 70], belt: [120, 60], joint: [74, 38], mia: [40, 24], noor: [40, 24], tess: [40, 24], max: [40, 24], thief: [40, 24], boss: [40, 24], robot: [48, 28], crowd: [80, 40], tiles: [90, 50] }[n.kind] || [66, 36]; return k / Math.hypot(dx / len / rx, dy / len / ry); };
      let s = gap(na, a.k), t = gap(nb, b.k);
      if (s + t > len - 24) { const f = Math.max(0, len - 24) / (s + t); s *= f; t *= f; }
      const at = (d) => [a.x + (dx * d) / len, a.y + (dy * d) / len], p = at(s), q = at(len - t);
      const path = `M${p.map(Math.round)}L${q.map(Math.round)}`, ang = Math.atan2(dy, dx) * 180 / Math.PI, mid = at((s + len - t) / 2);
      let out = `<path class="road" d="${path}"/><path class="way ${e.type}" d="${path}"/><path class="tip ${e.type}" transform="translate(${q}) rotate(${ang})" d="M0 0l-15-7v14z"/>`;
      const shape = { go: '<circle r="9"/>', ok: `<circle r="13"/>${ICON.ok}`, bad: `<circle r="13"/>${ICON.bad}`, mail: '<rect x="-14" y="-10" width="28" height="20" rx="2"/><path d="M-14-9l14 10 14-10"/>', bug: '<ellipse rx="12" ry="10"/><path d="M0-10v20M-10-6l-6-5M-12 1h-7M-10 6l-5 5M10-6l6-5M12 1h7M10 6l5 5"/>' }[e.type];
      if (shape) {
        const dur = Math.max(1.6, (len - s - t) / 110);
        out += still.matches ? `<g class="packet ${e.type}" transform="translate(${mid})">${shape}</g>`
          : (len > 260 ? [0, dur / 2] : [0]).map((d) => `<g class="packet ${e.type}"><animateMotion dur="${dur}s" begin="${-d}s" repeatCount="indefinite" path="${path}"/>${shape}</g>`).join('');
      }
      if (e.type === 'stop') out += `<g class="packet bad" transform="translate(${mid})"><circle r="15"/>${ICON.bad}</g>`;
      if (e.text) { const w = wide(e.text, 16) + 16; out += `<g class="note" transform="translate(${mid[0] + 14},${mid[1] - 42})"><rect x="${-w / 2}" width="${w}" height="24" rx="4"/><text y="17" text-anchor="middle">${esc(e.text)}</text></g>`; }
      return [key, out];
    }
    // The tile that a thing stands on.
    function pad(n, p) {
      const r = ({ shop: 112, crowd: 104, joint: 88, cube: 58, bug: 58, mail: 58, light: 50, gauge: 58, lock: 56, parcel: 64, clock: 52, cloud: 72, gate: 72, phone: 56, doc: 62, server: 74, db: 66, page: 82, code: 82, robot: 56, pay: 62 }[n.kind] || 50) * p.k;
      if (['board', 'tiles', 'belt', 'pyramid'].includes(n.kind)) return '';
      const h = r / 2;
      return `<path class="side" d="M${-r} 0L0 ${h}L${r} 0v8L0 ${h + 8}L${-r} 8z"/><path class="top" d="M${-r} 0L0 ${-h}L${r} 0L0 ${h}z"/>`;
    }
    function draw(state, fresh = true) {
      last = state;
      if (!svg.clientWidth) return; // drawn as soon as it can be seen
      fit(); aim(state);
      const order = new Map([...state.nodes].sort((a, b) => a[1].y - b[1].y));
      keyed(nodes, order, (n, p) => `<g class="pop"><g transform="scale(${p.k.toFixed(3)})">${S[n.kind](n.arg)}</g></g>`, fresh);
      keyed(tags, order, tag, fresh);
      keyed(pads, order, pad, fresh);
      const have = new Map([...edges.children].map((el) => [el.dataset.id, el]));
      const wanted = new Map([...state.edges].map((e) => line(e, state)));
      for (const [k, el] of have) if (!wanted.has(k) || el.__body !== wanted.get(k)) { el.remove(); have.delete(k); }
      for (const [k, body] of wanted) if (!have.has(k)) { const el = document.createElementNS('http://www.w3.org/2000/svg', 'g'); el.dataset.id = k; el.innerHTML = body; el.__body = body; edges.append(el); }
    }
    const watcher = new ResizeObserver(() => { if (!last || !svg.clientWidth) return; if (!fit() && nodes.firstChild) aim(last); else { nodes.innerHTML = tags.innerHTML = edges.innerHTML = pads.innerHTML = ''; draw(last, false); } });
    watcher.observe(svg);
    return {
      draw,
      replay() { nodes.innerHTML = tags.innerHTML = edges.innerHTML = pads.innerHTML = ''; if (last) draw(last); },
      pause(on) { on ? svg.pauseAnimations() : svg.unpauseAnimations(); svg.classList.toggle('paused', on); },
    };
  }
  // One thing as a small picture, for lists.
  const picture = (kind, arg = '') => `<svg class="scenery" viewBox="${{ shop: '-105 -118 210 180', pyramid: '-180 -185 360 310', bug: '-54 -80 108 104', board: '-150 -140 300 160' }[kind] || '-75 -122 150 170'}" aria-hidden="true">${S[kind](arg)}</svg>`;
  return { mount, apply, empty, esc, picture };
})();
