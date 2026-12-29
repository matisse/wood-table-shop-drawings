/* Table geometry: turns the inputs into every dimension the drawings need. Inches throughout. */
(function () {
  const EPS = 1e-6;
  const floorTo = (x, s) => Math.floor(x / s + EPS) * s;
  const ceilTo = (x, s) => Math.ceil(x / s - EPS) * s;
  const roundTo = (x, s) => Math.round(x / s) * s;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  function frac(x) {
    const neg = x < 0; x = Math.abs(x);
    let n = Math.round(x * 32), exact = Math.abs(x * 32 - n) < 0.02;
    let whole = Math.floor(n / 32), num = n % 32, den = 32;
    while (num && num % 2 === 0) { num /= 2; den /= 2; }
    const s = num ? (whole ? whole + '-' : '') + num + '/' + den : String(whole);
    return (neg ? '-' : '') + (exact ? '' : '≈') + s;
  }
  const fmt = x => frac(x) + '"';

  function parseInches(str) {
    const s = String(str).trim().replace(/["”″]|\s*in(ches)?\.?$/g, '').trim();
    let m;
    if (/^\d*\.?\d+$|^\d+\.$/.test(s)) return parseFloat(s);
    if ((m = s.match(/^(\d+)\s*\/\s*(\d+)$/)) && +m[2]) return m[1] / m[2];
    if ((m = s.match(/^(\d+)[\s-]+(\d+)\s*\/\s*(\d+)$/)) && +m[3]) return +m[1] + m[2] / m[3];
    return NaN;
  }

  // Tangential dimensional change coefficients, USDA Wood Handbook Table 13-5.
  // Monterey pine: 0.27% tangential unit shrinkage per 1% moisture change,
  // Business Queensland radiata pine page (reconditioned timber).
  const SPECIES = {
    'Monterey pine': 0.0027,
    'White oak': 0.00365, 'Red oak': 0.00369, 'Black walnut': 0.00274, 'Hard maple': 0.00353,
    'Black cherry': 0.00248, 'White ash': 0.00274, 'American beech': 0.00431, 'Hickory': 0.00411,
  };

  const BOTANICAL = { 'Monterey pine': 'Pinus radiata' };
  const fullName = s => BOTANICAL[s] ? `${s} (${BOTANICAL[s]})` : s;

  // Grizzly PRO T32540 dual-spindle doweling joiner. Limits from the owner's manual and product page.
  const JOINER = {
    name: 'Grizzly PRO T32540', pair: 1.25, maxDepth: 1.5, minH: 0.375, maxH: 1.6875,
    bits: { 8: 'T32541, supplied', 10: 'T32542, optional', 12: 'T32543, optional' },
    manual: 'https://cdn0.grizzly.com/manuals/t32540_m.pdf',
  };

  const DEFAULTS = {
    project: 'Wood dining table', drawnBy: '', date: '', rev: 'A', species: 'Monterey pine',
    topW: 42, topL: 72, topT: 1.25, maxBoard: 7.75, ends: 'breadboard', bbW: 3,
    height: 30, leg: 3, legStock: 1.5, apronW: 3, apronT: 1.25,
    ovSide: 3, ovEnd: 6, setback: 0.25, chamfer: 0.125,
    tenT: null, tenL: null, shTop: null, shBot: null,
    bit: 8, dowL: null, dowPitch: 24, mcSwing: 4, waste: 20,
  };

  function build(p) {
    const issues = [];
    const err = (msg, f) => issues.push({ lvl: 'error', msg, f });
    const warn = (msg, f) => issues.push({ lvl: 'warn', msg, f });
    const m = { ...p };
    for (const k of Object.keys(DEFAULTS)) {
      if (typeof DEFAULTS[k] !== 'number' || (k === 'bbW' && p.ends !== 'breadboard')) continue;
      const zeroOk = ['ovSide', 'ovEnd', 'setback', 'chamfer', 'mcSwing', 'waste'].includes(k);
      if (!Number.isFinite(p[k]) || p[k] < 0 || (!zeroOk && p[k] <= 0)) err('Enter a valid number of inches, such as 1.25 or 1-1/4.', k);
    }
    for (const k of ['tenT', 'tenL', 'shTop', 'shBot', 'dowL'])
      if (p[k] !== null && !(p[k] > 0)) err('Enter a valid size, or clear the field to use the automatic value.', k);
    if (issues.length) return { m: null, issues, auto: {} };

    const { topW: W, topL: L, topT: T, leg: s, apronW: aw, apronT: at, setback: sb } = p;
    // Top
    m.nb = Math.ceil(W / p.maxBoard - EPS); m.bw = W / m.nb;
    // Leg
    m.plies = Math.ceil(s / p.legStock - EPS); m.plyT = s / m.plies; m.legLen = p.height - T;
    m.coef = SPECIES[p.species] ?? 0.00365; m.move = W * m.coef * p.mcSwing; m.moveSide = m.move / 4;
    // Base
    m.baseL = L - 2 * p.ovEnd; m.baseW = W - 2 * p.ovSide;
    m.longS = m.baseL - 2 * s; m.endS = m.baseW - 2 * s;
    m.clear = m.legLen - aw;

    // Apron tenons
    const auto = {};
    auto.tenT = Math.max(0.25, roundTo(at * 0.4, 0.125));
    m.tenT = p.tenT ?? auto.tenT;
    m.tc = (at - m.tenT) / 2; m.mc = sb + m.tc; m.mFar = m.mc + m.tenT;
    const maxTen = s - m.mFar - 1 / 16;                       // where the two mortises would meet
    auto.tenL = Math.max(0.5, floorTo(Math.min(maxTen - 0.3125, s * 0.6), 0.125));
    auto.shTop = Math.max(0.5, roundTo(aw * 0.2, 0.125));
    auto.shBot = Math.max(0.25, roundTo(aw * 0.1, 0.125));
    m.tenL = p.tenL ?? auto.tenL; m.shTop = p.shTop ?? auto.shTop; m.shBot = p.shBot ?? auto.shBot;
    m.tenW = aw - m.shTop - m.shBot; m.mortD = m.tenL + 1 / 16;
    m.longO = m.longS + 2 * m.tenL; m.endO = m.endS + 2 * m.tenL;

    // Dowels in the glued edges between top boards
    // Breadboard ends: a shallow tongue plus longer tenons. Only the center tenon is glued; the rest slide on pins.
    m.bb = null; m.panL = L; m.boardL = L; m.lead = 1;
    if (p.ends === 'breadboard') {
      const w = p.bbW, k = m.bb = { w, tt: Math.max(0.25, roundTo(T / 3, 0.125)), hd: 0.5, tenL: floorTo(Math.min(w - 1, w * 0.6), 0.125) };
      k.cl = ceilTo(m.move / 2 + 1 / 32, 1 / 16);              // half the full swing, each side
      k.n = Math.max(3, Math.ceil(W / 10 - EPS)); if (k.n % 2 === 0) k.n++;
      k.tw = Math.max(2, floorTo(W / (2 * k.n), 0.5));
      k.pitch = floorTo((W - 2 * Math.max(1, k.cl + 0.5) - k.tw) / (k.n - 1), 0.125);
      k.c0 = (W - k.pitch * (k.n - 1)) / 2; k.set = k.c0 - k.tw / 2; k.gs = k.set - k.cl;
      k.pos = Array.from({ length: k.n }, (_, i) => k.c0 + i * k.pitch);
      k.mortD = k.tenL + 1 / 16; k.pin = clamp(roundTo(T * 0.3, 0.125), 0.25, 0.5); k.pinX = roundTo(k.tenL / 2, 1 / 16);
      k.pinL = T - 0.25; k.slot = k.pin + 2 * k.cl; k.pins = 2 * k.n;
      m.panL = L - 2 * w; m.boardL = m.panL + 2 * k.tenL; m.lead = 1 + k.tenL;
    }

    // The joiner drills two holes at a time, centered on a layout mark. 38 mm dowels are treated as 1-1/2".
    auto.dowL = clamp(floorTo(m.bw * 0.4, 0.25), 1, 1.5);
    m.dowD = p.bit / 25.4; m.dowL = p.dowL ?? auto.dowL; m.holeD = m.dowL / 2 + 1 / 16;
    const PL = m.panL, e0 = Math.min(4, PL / 6), room = PL - 2 * e0; // marks sit at the exact spacing, centered on the length
    const nd = Math.max(2, Math.floor(room / p.dowPitch + EPS) + 1);
    m.dowN = nd; m.dowP = p.dowPitch > room ? floorTo(room, 0.125) : p.dowPitch; m.dowE = (PL - m.dowP * (nd - 1)) / 2;
    m.marks = Array.from({ length: nd }, (_, i) => (L - PL) / 2 + m.dowE + i * m.dowP);
    m.dowPos = m.marks.flatMap(x => [x - JOINER.pair / 2, x + JOINER.pair / 2]);
    m.dowQty = 2 * nd * (m.nb - 1);
    m.dowLen = Math.abs(m.dowL - 1.5) < EPS ? '38 mm' : fmt(m.dowL); m.dowName = `${p.bit} mm × ${m.dowLen}`;

    // Seasonal movement and top buttons
    const b = m.btn = { w: 1.25, body: 1.25, tt: 0.375, z0: 0.5, draw: 1 / 16 };
    b.gap = Math.max(0.125, ceilTo(m.moveSide + 1 / 32, 1 / 16));
    b.tongue = 2 * b.gap + 0.25; b.th = b.z0 - b.draw + b.tt;
    b.slotH = b.tt + 1 / 16; b.slotD = b.tongue + 1 / 16; b.slotL = ceilTo(b.w + 2 * b.gap, 0.125);
    b.screw = Math.max(1, floorTo(b.draw + b.th + 0.65 * T, 0.25));
    const spread = span => {
      const n = Math.max(2, Math.ceil((span - 10) / 18 - EPS) + 1);
      const pitch = Math.max(0, floorTo((span - 10) / (n - 1), 0.5)), e = (span - pitch * (n - 1)) / 2;
      return { n, pitch, e, pos: Array.from({ length: n }, (_, i) => e + i * pitch) };
    };
    m.bLong = spread(m.longS); m.bEnd = spread(m.endS); m.btnQty = 2 * (m.bLong.n + m.bEnd.n);

    // Checks
    if (T >= p.height) err('Overall height must be greater than the top thickness.', 'height');
    if (m.longS < 14) err('The long aprons come out too short. Reduce the end overhang or leg size.', 'ovEnd');
    if (m.endS < 14) err('The end aprons come out too short. Reduce the side overhang or leg size.', 'ovSide');
    if (m.legLen <= aw + 2) err('The apron is too wide for this table height.', 'apronW');
    if (sb + at > s - p.chamfer) err('Apron thickness plus setback is wider than the leg.', 'apronT');
    if (m.tenT >= at - 0.25) err('The apron tenon needs a shoulder of at least 1/8" on each cheek.', 'tenT');
    if (m.tenW < 1) err('The shoulders leave too little tenon. Reduce the top or bottom shoulder.', 'shTop');
    if (maxTen < 0.5) err('There is no room for two mortises in this leg. Use a larger leg, thinner apron or smaller setback.', 'leg');
    else if (m.tenL > maxTen + EPS) err(`Apron tenons collide inside the leg. The longest that fits is ${fmt(floorTo(maxTen, 1 / 16))}.`, 'tenL');
    if (m.dowD > T * 0.6) err('The dowel is too thick for this top.', 'bit');
    if (m.nb > 1 && (T / 2 < JOINER.minH || T / 2 > JOINER.maxH)) err('The T32540 cannot center holes in this top. It needs a top between 3/4" and 3-3/8" thick.', 'topT');
    if (m.nb > 1 && m.holeD > JOINER.maxDepth + EPS) err('The T32540 drills up to 1-1/2" deep. Use a dowel no longer than 2-7/8".', 'dowL');
    if (m.nb > 1 && 2 * m.holeD > m.bw - 0.5) err('Dowel holes meet inside the boards. Use a shorter dowel.', 'dowL');
    if (m.dowP < 2 * JOINER.pair) err('The dowel pairs are too close together. Use a spacing of at least 2-1/2".', 'dowPitch');
    if (m.bb) {
      const k = m.bb;
      if (k.w < 2) err('Breadboards need to be at least 2" wide to hold the tenons.', 'bbW');
      else if (k.w > p.maxBoard + EPS) err('The breadboard is wider than the widest board allowed.', 'bbW');
      else if (k.w > p.ovEnd + sb + at) err('The breadboard reaches over the buttons on the end aprons. Make it narrower or increase the end overhang.', 'bbW');
      else if (k.slot > k.tw - 1 || k.pitch - k.tw - 2 * k.cl < 1) err('The breadboard tenons have no room for this much movement. Lower the moisture swing.', 'mcSwing');
    }
    if (p.chamfer * 2 > Math.min(T, at, s) - 0.25) err('The chamfer is too large for the parts.', 'chamfer');
    if (at - b.slotD < 0.25) err('The button mortises would leave under 1/4" of apron. Use a thicker apron, or a lower moisture swing.', 'apronT');
    if (b.z0 + b.slotH > aw - 0.5) err('The apron is too narrow for the button mortises.', 'apronW');
    if (!issues.length) {
      if (m.clear < 24) warn(`Clearance under the apron is ${fmt(m.clear)}. Many builders aim for 24" or more, so check it against your chairs and arms.`);
      if (p.chamfer > sb) warn('The chamfer is deeper than the apron setback, so it will show a notch where apron meets leg.');
      if (m.nb > 1 && m.dowP < p.dowPitch) warn(`The top is too short for dowel pairs ${fmt(p.dowPitch)} apart, so they are drawn at ${fmt(m.dowP)}.`);
      if (m.mc < 0.375) warn(`Only ${fmt(m.mc)} of leg remains outside the mortise. Increase the setback for a stronger wall.`);
      for (let i = 1; i < m.plies; i++) {
        const g = i * m.plyT;
        if (g > m.mc - 1 / 16 && g < m.mFar + 1 / 16) { warn('A leg glue line runs through the long apron mortise. Adjust the setback to move it clear.'); break; }
      }
      if (Math.abs(m.plyT - p.legStock) > 0.001) warn(`Leg layers must be planed from ${fmt(p.legStock)} to ${fmt(m.plyT)} to finish at ${fmt(s)}.`);
      if (Math.abs(m.bw * 32 - Math.round(m.bw * 32)) > 0.02) warn(`Equal boards come out at ${m.bw.toFixed(3)}", which is not an even 1/32". Work from the decimal size.`);
    }
    return { m: issues.some(i => i.lvl === 'error') ? null : m, issues, auto };
  }

  // Cut list
  function cutList(m) {
    const rows = [], b = m.btn;
    const add = (mark, part, qty, t, w, l, rt, rw, rl, note) => rows.push({ mark, part, qty, t, w, l, rt, rw, rl, note });
    add('T1', 'Top board', m.nb, m.topT, m.bw, m.boardL, null, m.bw + 0.25, m.boardL + 2, m.bb ? `Includes ${fmt(m.bb.tenL)} tenons; cut them after glue-up` : 'Trim panel to length after glue-up');
    if (m.bb) add('BB', 'Breadboard end', 2, m.topT, m.bb.w, m.topW, null, m.bb.w + 0.25, m.topW + 1, `Grain runs across the table; ${m.bb.n} mortises each`);
    add('L1', 'Leg layer', 4 * m.plies, m.plyT, m.leg, m.legLen, null, m.leg + 0.25, m.legLen + 1, `${m.plies} layers per leg; 2 legs each hand`);
    add('A1', 'Long apron', 2, m.apronT, m.apronW, m.longO, null, m.apronW + 0.25, m.longO + 1, `${fmt(m.longS)} shoulder to shoulder`);
    add('A2', 'End apron', 2, m.apronT, m.apronW, m.endO, null, m.apronW + 0.25, m.endO + 1, `${fmt(m.endS)} shoulder to shoulder`);
    if (m.dowQty) rows.push({ mark: 'D1', part: 'Edge dowel', qty: m.dowQty, dia: `${m.bit} mm`, len: m.dowLen, l: m.dowL, quarter: 'Purchased', note: `Fluted hardwood; ${m.dowN} pairs per joint, ${m.nb - 1} joint${m.nb > 2 ? 's' : ''}` });
    if (m.bb) rows.push({ mark: 'P1', part: 'Breadboard pin', qty: m.bb.pins, dia: `${frac(m.bb.pin)}"`, len: fmt(m.bb.pinL), l: m.bb.pinL, quarter: 'Purchased', note: `Hardwood dowel rod; ${m.bb.n} per end` });
    add('BT', 'Top button', m.btnQty, b.th, b.w, b.body + b.tongue, null, null, null, 'Grain runs along the tongue; cut from offcuts');
    const quarter = t => t <= 0.8126 ? [4, 1] : t <= 1.0626 ? [5, 1.25] : t <= 1.3126 ? [6, 1.5] : t <= 1.8126 ? [8, 2] : t <= 2.3126 ? [10, 2.5] : [12, Math.max(3, Math.ceil(t + 0.25))];
    const lumber = {};
    for (const r of rows) {
      if (!r.rw) continue;
      const [q, nom] = quarter(r.t); r.quarter = q + '/4'; r.bf = r.qty * nom * r.rw * r.rl / 144;
      lumber[r.quarter] = (lumber[r.quarter] || 0) + r.bf;
    }
    return { rows, lumber: Object.entries(lumber).map(([q, bf]) => ({ q, net: bf, buy: Math.ceil(bf * (1 + m.waste / 100)) })) };
  }

  window.Model = { build, cutList, fmt, frac, parseInches, DEFAULTS, SPECIES, JOINER, fullName };
})();
