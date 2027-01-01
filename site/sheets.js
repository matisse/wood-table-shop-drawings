/* The drawing sheets: seven, plus one for breadboard ends when chosen. */
(function () {
  const { Sheet, LW, DASH, pick, tw } = Draw, { fmt, frac } = Model;
  const THIN = { w: LW.thin }, HID = { w: LW.hid, dash: DASH.hid, layer: 'HIDDEN' }, CTR = { w: LW.thin, dash: DASH.ctr, layer: 'CENTER' }, PHAN = { w: LW.thin, dash: DASH.phan, layer: 'CENTER' };
  const oct = (x, y, w, h, c) => [[x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + h - c], [x + w - c, y + h], [x + c, y + h], [x, y + h - c], [x, y + c]];
  const TITLES = ['Overview and notes', 'General assembly', 'Table top', 'Legs', 'Aprons', 'Joinery details', 'Cut list and sequence'], BBT = 'Breadboard ends';
  const titles = m => m.bb ? [...TITLES, BBT] : TITLES;

  const CREDIT = 'Generated using https://github.com/matisse/wood-table-shop-drawings/';
  function frame(sh, m, i, scale) {
    sh.cur = null;
    const R = (x, y, w, h, o) => sh.line([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], { close: 1, ...o });
    R(.35, .35, 16.3, 10.3, { w: .03 });
    const y = 9.88; sh.line([[.35, y], [16.65, y]], { w: .02 });
    const cell = (x, label, val, o = {}) => { sh.text(x + .09, y + .19, label, { size: .085 }); let size = o.size || .15; while (tw(val, size, 1) > o.w - .18 && size > .08) size -= .005; sh.text(x + .09, y + .47, val, { size, bold: 1 }); if (x > .4) sh.line([[x, y], [x, 10.65]], THIN); };
    cell(.35, 'PROJECT', m.project || 'Untitled', { w: 3.4, size: .19 });
    cell(3.75, 'SHEET TITLE', titles(m)[i], { w: 2.75, size: .19 });
    cell(6.5, 'MATERIAL', m.species, { w: 1.55 });
    cell(8.05, 'SCALE (ON 11 × 17)', scale, { w: 1.6 });
    cell(9.65, 'DRAWN BY', m.drawnBy || '—', { w: 1.35 });
    cell(11, 'DATE', m.date || '—', { w: 1.1 });
    cell(12.1, 'REV', m.rev || '—', { w: .6 });
    cell(12.7, 'SHEET', `${i + 1} OF ${titles(m).length}`, { w: 1.05 });
    sh.line([[13.75, y], [13.75, 10.65]], THIN);
    ['UNLESS NOTED: DIMENSIONS IN INCHES, FINISHED', 'SIZES ±1/32", JOINERY ±1/64". WORK FROM', 'WRITTEN DIMENSIONS. DO NOT SCALE THE PRINT.'].forEach((t, j) => sh.text(13.84, y + .17 + j * .155, t, { size: .1 }));
    sh.text(13.84, y + .66, CREDIT, { size: .085 });
  }

  /* ---------- isometric ---------- */
  // Prism: 2D profile (counter-clockwise) extruded along an axis.
  function prism(prof, ax, a, b, deco) {
    const P = (u, v, w) => ax === 'z' ? [u, v, w] : ax === 'x' ? [w, u, v] : [v, w, u]; // keeps right-handed order
    const faces = [prof.map(q => P(q[0], q[1], b)), prof.map(q => P(q[0], q[1], a)).reverse()];
    prof.forEach((q, i) => { const r = prof[(i + 1) % prof.length]; faces.push([P(q[0], q[1], a), P(r[0], r[1], a), P(r[0], r[1], b), P(q[0], q[1], b)]); });
    const all = faces.flat(), c = [0, 1, 2].map(k => all.reduce((t, q) => t + q[k], 0) / all.length);
    return { faces, key: c[0] - c[1] + c[2], deco: deco || [] };
  }
  const box = (x, y, z, dx, dy, dz, deco) => prism([[x, y], [x + dx, y], [x + dx, y + dy], [x, y + dy]], 'z', z, z + dz, deco);
  const iso = ([x, y, z]) => [(x + y) / Math.SQRT2, -(-x + y + 2 * z) / Math.sqrt(6)];
  function drawIso(sh, items, bx, by, bw, bh) {
    sh.cur = null;
    const pts = items.flatMap(i => i.faces.flat().map(iso)), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, k = Math.min(bw / w, bh / h);
    const T = q => { const [x, y] = iso(q); return [bx + (bw - w * k) / 2 + (x - x0) * k, by + (bh - h * k) / 2 + (y - y0) * k]; };
    for (const it of items) {
      for (const f of it.faces) {
        const [a, b, c] = f, u = b.map((v, i) => v - a[i]), v = c.map((t, i) => t - b[i]);
        const nx = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const len = Math.hypot(...nx); if (len < 1e-9 || (nx[0] - nx[1] + nx[2]) / len <= 0.01) continue;
        const lit = nx[2] / len > .9 ? '#fff' : nx[1] / len < -.6 ? '#f0f0f0' : nx[0] / len > .6 ? '#dedede' : '#f7f7f7';
        sh.line(f.map(T), { close: 1, fill: lit, w: .01 });
      }
      for (const d of it.deco) sh.line(d.pts.map(T), { close: d.fill ? 1 : 0, fill: d.fill, w: d.w ?? .006 });
    }
    return T;
  }
  const byDepth = a => a.sort((p, q) => p.key - q.key);

  // A leg with its mortises. hx, hy: +1 when the table interior lies toward +x / +y.
  function isoLeg(m, x, y, z0, z1, hx, hy, c) {
    const s = m.leg, deco = [], zt = z1 - m.shTop, zb = zt - m.tenW, D = '#444';
    const X = u => hx > 0 ? x + u : x + s - u, Y = u => hy > 0 ? y + u : y + s - u; // u measured from outer faces
    for (let i = 1; i < m.plies; i++) {
      const g = Y(i * m.plyT);
      deco.push({ pts: [[x + s, g, z0 + c], [x + s, g, z1]] }, { pts: [[x + c * 0, g, z1], [x + s, g, z1]] });
    }
    if (hx > 0) deco.push({ pts: [[x + s, Y(m.mc), zb], [x + s, Y(m.mFar), zb], [x + s, Y(m.mFar), zt], [x + s, Y(m.mc), zt]], fill: D });
    if (hy < 0) deco.push({ pts: [[X(m.mc), y, zb], [X(m.mFar), y, zb], [X(m.mFar), y, zt], [X(m.mc), y, zt]], fill: D });
    return prism(oct(x, y, s, s, c), 'z', z0, z1, deco);
  }
  // Apron with tenons. dir 'x' or 'y'; o = outer-face coordinate; h = +1 when interior is on the + side.
  function isoApron(m, dir, a, len, o, h, zTop, ends = [1, 1]) {
    const f = h > 0 ? o : o - m.apronT, t = h > 0 ? o + m.tc : o - m.tc - m.tenT, z = zTop - m.apronW, tz = zTop - m.shTop - m.tenW, out = [];
    const B = (u, v, zz, du, dv, dz) => dir === 'x' ? box(u, v, zz, du, dv, dz) : box(v, u, zz, dv, du, dz);
    if (ends[0]) out.push(B(a - m.tenL, t, tz, m.tenL, m.tenT, m.tenW));
    const body = B(a, f, z, len, m.apronT, m.apronW); out.push(body);
    if (ends[1]) out.push(B(a + len, t, tz, m.tenL, m.tenT, m.tenW));
    return out;
  }
  function isoTable(m, ex, ey, ez) {
    const s = m.leg, x0 = m.ovEnd, y0 = m.ovSide, x1 = x0 + m.baseL - s, y1 = y0 + m.baseW - s, z = m.legLen, c = m.chamfer, sb = m.setback, it = [];
    it.push(isoLeg(m, x0 - ex, y0 - ey, 0, z, 1, 1, c), isoLeg(m, x1 + ex, y0 - ey, 0, z, -1, 1, c), isoLeg(m, x0 - ex, y1 + ey, 0, z, 1, -1, c), isoLeg(m, x1 + ex, y1 + ey, 0, z, -1, -1, c));
    const T = ex ? [1, 1] : [0, 0];
    it.push(...isoApron(m, 'x', x0 + s, m.longS, y0 + sb - ey, 1, z, T), ...isoApron(m, 'x', x0 + s, m.longS, y0 + m.baseW - sb + ey, -1, z, T));
    it.push(...isoApron(m, 'y', y0 + s, m.endS, x0 + sb - ex, 1, z, T), ...isoApron(m, 'y', y0 + s, m.endS, x0 + m.baseL - sb + ex, -1, z, T));
    byDepth(it);
    const seams = []; const bw = m.bb ? m.bb.w : 0, zT = z + ez + m.topT;
    for (let i = 1; i < m.nb; i++) seams.push({ pts: m.bb ? [[bw, i * m.bw, zT], [m.topL - bw, i * m.bw, zT]] : [[c, i * m.bw, zT], [m.topL, i * m.bw, zT], [m.topL, i * m.bw, z + ez]] });
    if (m.bb) for (const x of [bw, m.topL - bw]) seams.push({ pts: [[x, m.topW, zT], [x, 0, zT], [x, 0, z + ez]], w: .01 });
    it.push(prism(oct(0, 0, m.topL, m.topW, c), 'z', z + ez, z + ez + m.topT, seams)); return it;
  }

  /* ---------- sheet 1 ---------- */
  function s1(m) {
    const sh = new Sheet(TITLES[0]);
    sh.text(.75, 1.0, (m.project || 'Untitled').toUpperCase(), { size: .32, bold: 1 });
    sh.text(.75, 1.32, `${frac(m.topL)} × ${frac(m.topW)} × ${frac(m.height)} HIGH  |  ${m.species.toUpperCase()}`, { size: .16 });
    drawIso(sh, isoTable(m, 0, 0, 0), .75, 1.6, 5.2, 4.2); sh.heading(.75, 6.15, '1', 'ISOMETRIC VIEW', 'NOT TO SCALE' + (Math.min(m.ovSide, m.ovEnd) + m.setback >= m.apronW ? '. APRONS ARE HIDDEN BY THE TOP OVERHANG.' : ''));
    drawIso(sh, isoTable(m, Math.max(6, m.topL * .09), Math.max(6, m.topL * .09), m.topL * .36), 6.1, .75, 5.7, 7.9); sh.heading(6.6, 9.2, '2', 'EXPLODED VIEW', 'NOT TO SCALE');
    // Design data and index
    let y = 6.85; sh.text(.75, y, 'DESIGN SIZES', { size: .15, bold: 1 }); y += .08;
    const data = [['Top', `${frac(m.topW)} × ${frac(m.topL)} × ${frac(m.topT)}`], ['Top boards', `${m.nb} at ${fmt(m.bw)} wide`], ...(m.bb ? [['Breadboard ends', `2 at ${fmt(m.bb.w)} wide`]] : []), ['Legs', `${frac(m.leg)} × ${frac(m.leg)}, ${m.plies} layer${m.plies > 1 ? 's' : ''} at ${fmt(m.plyT)}`], ['Aprons', `${frac(m.apronW)} × ${frac(m.apronT)}`], ['Clear under apron', fmt(m.clear)], ['Chamfer', `${fmt(m.chamfer)} × 45°`], ['Overhang', `${fmt(m.ovEnd)} ends, ${fmt(m.ovSide)} sides`]];
    for (const [a, b] of data) { y += .23; sh.text(.75, y, a); sh.text(2.15, y, b, { bold: 1 }); sh.line([[.75, y + .06], [4.5, y + .06]], { w: .004 }); }
    // Notes
    y = 1.0; const x = 12.1, w = 4.2; sh.text(x, y, 'GENERAL NOTES', { size: .15, bold: 1 }); y += .28;
    const notes = [
      `Material: ${Model.fullName(m.species)}, kiln dried and acclimated to the shop before milling.`,
      `Aprons join the legs with mortise and tenon. Top boards are edge glued with pairs of dowels. Each leg is ${m.plies} layer${m.plies > 1 ? 's' : ''} of ${fmt(m.plyT)} stock, face glued to finish ${frac(m.leg)} × ${frac(m.leg)}. Buttons fit mortises in the aprons.`,
      `Chamfer all exposed corners ${fmt(m.chamfer)} × 45°: top edges and corners, leg corners and feet, and apron lower edges. Keep joint shoulders and mating faces square.`,
      'Cut mortises first, then fit tenons to them for a snug, hand-pressed fit. Leave 1/16" at the bottom of each mortise for glue.',
      'Square the mortise ends, or round the tenon edges to match a router-cut mortise.',
      `Do not glue the top to the base. Expect about ${fmt(Math.max(1, Math.ceil(m.move * 16 - .02)) / 16)} of total width change over a ${m.mcSwing}% moisture swing in flat-sawn stock. The buttons allow for it.`,
      ...(m.bb ? ['Breadboard ends are mortised to a tongue and tenons on the panel. Glue only the center tenon (sheet 8). The panel edges will move slightly past or short of the breadboard ends with the seasons.'] : []),
      'Glue the end aprons and legs first, then join the two end frames with the long aprons.',
      'Mark the leg hands before cutting. Two legs are mirror images of the other two (sheet 4).',
      'Finish both faces of the top equally.',
    ];
    notes.forEach((t, i) => { sh.text(x, y, i + 1 + '.', { bold: 1 }); y = sh.para(x + .28, y, t, w - .28) + .09; });
    y += .22; sh.text(x, y, 'SHEET INDEX', { size: .15, bold: 1 }); y += .05;
    titles(m).forEach((t, i) => { y += .22; sh.text(x, y, String(i + 1), { bold: 1 }); sh.text(x + .28, y, t); });
    y += .32; sh.para(x, y, m.species === 'Monterey pine' ? 'Movement coefficient 0.0027: 0.27% tangential unit shrinkage per 1% moisture, Business Queensland, https://www.business.qld.gov.au/industries/farms-fishing-forestry/forests-wood/ properties-timbers/radiata-pine' : 'Movement coefficient: USDA Forest Products Laboratory, Wood Handbook, Table 13-5. https://research.fs.usda.gov/download/treesearch/37440.pdf', w, { size: .1 });
    frame(sh, m, 0, 'NTS'); return sh;
  }

  /* ---------- sheet 2 ---------- */
  function s2(m) {
    const sh = new Sheet(TITLES[1]), { topL: L, topW: W, topT: T, height: H, leg: s, apronW: aw, apronT: at, setback: sb, ovEnd: oe, ovSide: os, chamfer: c, legLen: z } = m;
    const S = pick([[L + W, 4.3, 16.2], [W + H, 2.95, 9.3]], 2);
    const x1 = 1.75, gapX = 1.75, x2 = x1 + L / S + gapX, yP = 1.2 + W / S, yF = yP + 1.35 + H / S;
    // Plan
    const bx = m.bb ? m.bb.w : 0, P = sh.view('PLAN', x1, yP, S), ct = c / S > .015 ? c : 0;
    P.poly(oct(0, 0, L, W, c), {}); if (ct) P.rect(c, c, L - 2 * c, W - 2 * c, THIN);
    for (let i = 1; i < m.nb; i++) P.line([[bx, i * m.bw], [L - bx, i * m.bw]], THIN);
    if (m.bb) for (const x of [bx, L - bx]) P.line([[x, 0], [x, W]], { w: LW.obj });
    for (const x of [oe, L - oe - s]) for (const y of [os, W - os - s]) P.hid(x, y, s, s);
    for (const y of [os + sb, W - os - sb - at]) P.hid(oe + s, y, m.longS, at);
    for (const x of [oe + sb, L - oe - sb - at]) P.hid(x, os + s, at, m.endS);
    P.dimH(0, L, W, .56); P.dimH(0, oe, W, .24); P.dimH(oe, L - oe, W, .24); P.dimH(L - oe, L, W, .24);
    P.dimV(0, W, 0, -.95); P.dimV(0, os, 0, -.36, { out: 'b' }); P.dimV(os, W - os, 0, -.36); P.dimV(W - os, W, 0, -.36, { out: 'a' });
    P.dimV(0, m.bw, L, .4, { t: fmt(m.bw) + ' TYP' });
    P.text(L / 2, W / 2 + m.bw * .12, `${m.nb} BOARDS AT ${fmt(m.bw)} = ${fmt(W)}`, { a: 'm', bg: 1 });
    const cx = L * .68, ext = .2 * S;
    P.line([[cx, -ext], [cx, W + ext * .4]], PHAN);
    P.in(q => { const [px, py] = P.p(cx, -ext); q.line([[px, py], [px + .22, py]], { w: LW.obj }); q.arrow(px + .3, py, 0); q.text(px + .36, py + .055, 'A', { size: .16, bold: 1 }); });
    P.title(x1, yP + .4, '1', 'PLAN');
    // Elevations share one routine
    const elev = (name, x, len, ov, span) => {
      const V = sh.view(name, x, yF, S);
      V.poly(oct(0, z, len, T, c)); if (ct) { V.line([[0, z + c], [len, z + c]], THIN); V.line([[0, H - c], [len, H - c]], THIN); }
      if (m.bb) { if (name === 'FRONT ELEVATION') for (const x of [bx, len - bx]) V.line([[x, z], [x, H]], THIN); }
      V.rect(ov + s, z - aw, span, aw); if (ct) V.line([[ov + s, z - aw + c], [ov + s + span, z - aw + c]], THIN);
      for (const lx of [ov, len - ov - s]) {
        V.poly([[lx + c, 0], [lx + s - c, 0], [lx + s, c], [lx + s, z], [lx, z], [lx, c]]);
        if (ct) { V.line([[lx + c, c], [lx + c, z]], THIN); V.line([[lx + s - c, c], [lx + s - c, z]], THIN); V.line([[lx, c], [lx + s, c]], THIN); }
        if (name === 'END ELEVATION') for (let i = 1; i < m.plies; i++) { const g = lx < len / 2 ? lx + i * m.plyT : lx + s - i * m.plyT; V.line([[g, 0], [g, z]], THIN); }
      }
      V.line([[-.25 * S, 0], [len + .25 * S, 0]], { w: LW.thin });
      V.dimH(ov, ov + s, 0, -.27, { out: 'a' }); V.dimH(ov + s, len - ov - s, 0, -.27); V.dimH(len - ov - s, len - ov, 0, -.27);
      V.dimH(ov, len - ov, 0, -.55); return V;
    };
    const F = elev('FRONT ELEVATION', x1, L, oe, m.longS);
    F.dimV(0, H, 0, -.7); F.dimV(z, H, L, .4, { out: 'a' }); F.dimV(z - aw, z, L, .4); F.dimV(0, z - aw, L, .4);
    F.title(x1, yF + .9, '2', 'FRONT ELEVATION');
    const E = elev('END ELEVATION', x2, W, os, m.endS);
    E.dimV(0, z, W, .4); E.dimV(z, H, W, .4, { out: 'a' }); E.title(x2, yF + .9, '3', 'END ELEVATION');
    // Section A-A
    const ys = 1.2 + (W / S - H / S) / 2 + H / S, A = sh.view('SECTION A-A', x2, ys, S);
    for (const lx of [os, W - os - s]) A.rect(lx, 0, s, z, THIN);
    A.rect(os + s, z - aw, m.endS, aw, THIN);
    for (const y of [os + sb, W - os - sb - at]) A.cut([[y + c, z - aw], [y + at - c, z - aw], [y + at, z - aw + c], [y + at, z], [y, z], [y, z - aw + c]], { sp: .045 });
    A.cut(oct(0, z, W, T, c), { sp: .045 }); for (let i = 1; i < m.nb; i++) A.line([[i * m.bw, z], [i * m.bw, H]], { w: LW.obj });
    A.line([[-.25 * S, 0], [W + .25 * S, 0]], THIN);
    A.dimH(os + sb, W - os - sb, 0, -.27); A.dimV(0, z - aw, W, .4); 
    A.leader(os + sb + at / 2, z - aw * .6, .5, .55, ['LONG APRON']);
    A.title(x2, ys + .62, '4', 'SECTION A-A');
    frame(sh, m, 1, Draw.scaleName(S)); return sh;
  }

  /* ---------- sheet 3 ---------- */
  function s3(m) {
    const sh = new Sheet(TITLES[2]), { topL: L, topW: W, topT: T, chamfer: c, bw } = m, k = m.bb, w = k ? k.w : 0;
    const S = pick([[L, 1.9, 10.9], [W + T, 3.1, 9.3]], 2), x = 1.45, y = 1.5 + W / S;
    const V = sh.view('TOP - PLAN', x, y, S);
    V.poly(oct(0, 0, L, W, c)); if (c / S > .01) V.rect(c, c, L - 2 * c, W - 2 * c, THIN);
    for (let i = 1; i < m.nb; i++) {
      V.line([[w, i * bw], [L - w, i * bw]], { w: LW.obj });
      for (const q of m.dowPos) V.hid(q - m.dowD / 2, i * bw - m.dowL / 2, m.dowD, m.dowL);
    }
    if (k) for (const x of [w, L - w]) V.line([[x, 0], [x, W]], { w: LW.obj });
    if (k) [w / 2, L - w / 2].forEach((x, i) => { V.text(x, W - bw / 2 - .04 * S, `BB-${i + 1}`, { a: 'm', bold: 1, size: Math.min(.12, w / S * .3) }); V.in(q => { const [px, a] = V.p(x, W / 2 + bw * .8), b = V.p(x, W / 2 - bw * .8)[1]; q.line([[px, a], [px, b]], THIN); q.arrow(px, a, -Math.PI / 2); q.arrow(px, b, Math.PI / 2); }); });
    if (m.nb > 1) m.marks.forEach(q => V.line([[q, -.1 * S], [q, W + .1 * S]], CTR));
    const J0 = Model.JOINER, hp = J0.pair / 2, nearest = (m.marks[0] + m.marks[1]) / 2;
    for (let i = 0; i < m.nb; i++) { const yy = W - (i + .5) * bw; V.text(nearest, yy - .04 * S, `T1-${i + 1}`, { a: 'm', bold: 1, size: Math.min(.14, bw / S * .5) }); V.in(q => { const [px, py] = V.p(m.marks[1] + .12 * S, yy), e = m.marks[2] ? Math.min(.9, m.dowP / S - .24) : .7; if (e > .2) { q.line([[px, py], [px + e, py]], THIN); q.arrow(px, py, Math.PI); q.arrow(px + e, py, 0); } }); }
    V.dimH(0, L, W, .7); V.dimH(w, w + m.dowE, W, .34); if (k) V.dimH(L - w, L, 0, -.3, { out: 'b', t: `${fmt(w)} BREADBOARD` }); V.dimH(m.marks[0], m.marks[m.dowN - 1], W, .34, { t: `${m.dowN - 1} SPACE${m.dowN > 2 ? 'S' : ''} AT ${fmt(m.dowP)} = ${fmt(m.dowP * (m.dowN - 1))}` }); V.dimH(m.marks[m.dowN - 1], L - w, W, .34);
    V.dimV(0, W, 0, -.7); V.dimV(0, bw, 0, -.32); if (m.nb > 1) V.dimV(bw, 2 * bw, 0, -.32);
    V.title(x, y + .38, '1', 'TOP PLAN, ARROWS SHOW GRAIN');
    const ye = y + 1.15 + T / S, E = sh.view('BOARD EDGE', x, ye, S);
    E.rect(w, 0, m.panL, T); if (k) { for (const q of [w - k.tenL, L - w]) E.rect(q, (T - k.tt) / 2, k.tenL, k.tt); E.dimH(w, L - w, T, .3, { t: `${fmt(m.panL)} SHOULDER TO SHOULDER` }); }
    if (m.nb > 1) for (const q of m.dowPos) E.circ(q, T / 2, m.dowD / 2, THIN);
    if (m.nb > 1) for (const q of m.marks) E.line([[q, -.08 * S], [q, T + .08 * S]], CTR);
    E.dimV(0, T, k ? w - k.tenL : 0, -.32, { out: 'a' }); E.title(x, ye + .38, '2', 'BOARD EDGE, HOLE PAIRS CENTERED ON MARKS');
    let y2 = sh.para(x, ye + .9, `Drill both edges of inner boards and only the joining edge of the two outer boards. ${m.dowQty} dowels in total: ${m.dowN} pairs per joint. Apply glue to the full length of both edges and in the holes. Alternate growth rings, keep the best faces up and work from one reference face.`, Math.max(6, Math.min(9, L / S)));
    sh.para(x, y2 + .05, `Rip boards to ${fmt(bw)}: ${m.nb} equal boards make ${fmt(W)}, within the ${fmt(m.maxBoard)} maximum width. ${k ? `Leave 1" extra beyond the tenons at each end until after glue-up.` : 'Leave 1" extra length at each end until after glue-up.'}${m.nb > 1 ? ` Marks are dimensioned from the finished ${k ? 'shoulder' : 'end'}, so add ${k ? fmt(m.lead) : 'that 1"'} when laying out.` : ''}`, Math.max(6, Math.min(9, L / S)));
    // Details
    const dx = 12.05, D = pick([[2 * (m.holeD + .4), 1.2, 4.3], [3 * T, 5.5, 9.3]], 1), hw = m.holeD + .4;
    const y1 = 1.1 + T / D, J = sh.view('DOWEL JOINT SECTION', dx + .15 + hw / D, y1, D), zt = (T - m.dowD) / 2, zb = zt + m.dowD, g = m.holeD;
    if (m.nb > 1) {
      J.cut([[-hw, 0], [0, 0], [0, zt], [-g, zt], [-g, zb], [0, zb], [0, T], [-hw, T]], { ang: 45 }); J.cut([[hw, 0], [0, 0], [0, zt], [g, zt], [g, zb], [0, zb], [0, T], [hw, T]], { ang: 135 });
      const l = m.dowL / 2, e = 1 / 16; J.cut([[-l, zt + e], [-l + e, zt], [l - e, zt], [l, zt + e], [l, zb - e], [l - e, zb], [-l + e, zb], [-l, zb - e]], { ang: 0, sp: .045 });
      for (const q of [-hw, hw]) J.brk(q, 0, q, T);
      J.dimH(-g, 0, T, .3, { out: 'a' }); J.dimH(0, g, T, .3); J.dimH(-l, l, 0, -.3, { t: m.dowLen }); J.dimV(zt, zb, hw, .4, { t: `Ø${m.bit} mm` }); J.dimV(0, T, hw, .8);
      J.leader(0, T * .1, -.9, .62, 'GLUE FULL EDGE', { dir: -1 });
    }
    J.title(dx, y1 + .95, '3', 'DOWELED EDGE JOINT');
    const mw = 1.4, y3 = y1 + 1.6 + T / D, M = sh.view('EDGE HOLE', dx + .15 + mw / D, y3, D);
    M.line([[-mw, 0], [mw, 0]]); M.line([[-mw, T], [mw, T]]); M.brk(-mw, 0, -mw, T); M.brk(mw, 0, mw, T);
    for (const q of [-hp, hp]) { M.circ(q, T / 2, m.dowD / 2); M.line([[q, T / 2 - m.dowD], [q, T / 2 + m.dowD]], CTR); }
    M.line([[0, -.12 * D], [0, T + .12 * D]], CTR); M.line([[-hp - m.dowD, T / 2], [hp + m.dowD, T / 2]], CTR);
    M.dimH(-hp, hp, T, .3);
    M.dimV(T / 2, T, mw, .4, { out: 'a' }); M.leader(hp - m.dowD * .354, T / 2 - m.dowD * .354, .3, (T / 2) / D + .12, `2 × Ø${m.bit} mm × ${fmt(g)} DEEP`); M.leader(0, 0, -.2, .14, 'MARK', { dir: -1 });
    M.title(dx, y3 + .42, '4', 'HOLE PAIR, ONE PLUNGE');
    const y4 = y3 + 1.1 + T / D, K = sh.view('TOP EDGE CHAMFER', dx + .15, y4, D), kw = 1.5;
    K.cut([[0, c], [c, 0], [kw, 0], [kw, T], [c, T], [0, T - c]]); K.brk(kw, 0, kw, T);
    K.leader(c / 2, T - c / 2, .35, -.3, `${fmt(c)} × 45°, ALL EDGES AND CORNERS`); K.title(dx, y4 + .35, '5', 'EDGE CHAMFER');
    if (m.nb > 1) {
      let y5 = y4 + .84; sh.text(dx, y5, `${J0.name.toUpperCase()} SETUP`, { size: .13, bold: 1 });
      y5 = sh.para(dx, y5 + .2, `Fit ${m.bit} mm bits (${J0.bits[m.bit]}). Set the fence at 90°, height ${fmt(T / 2)}, depth ${fmt(g)}. Square each mark across both boards. With the fence on the top face, line up the viewer center line with the mark and plunge once per mark on each edge.`, 4.2);
      sh.para(dx, y5, `Joiner data: Grizzly manual, ${J0.manual}`, 4.3, { size: .09 });
    }
    frame(sh, m, 2, 'AS NOTED'); return sh;
  }

  /* ---------- legs ---------- */
  const legSection = m => { const s = m.leg, c = m.chamfer, a = m.mc, b = m.mFar, d = s - m.mortD; return [[c, 0], [s - c, 0], [s, c], [s, a], [d, a], [d, b], [s, b], [s, s - c], [s - c, s], [b, s], [b, d], [a, d], [a, s], [c, s], [0, s - c], [0, c]]; };
  function legPlies(V, m, sp) { // hatch each glued layer separately
    const s = m.leg, P = legSection(m);
    for (let i = 0; i < m.plies; i++) V.in(q => q.hatch([clipY(P, i * m.plyT, (i + 1) * m.plyT).map(r => V.p(...r))], { ang: i % 2 ? 135 : 45, sp }));
    for (let i = 1; i < m.plies; i++) {
      const g = i * m.plyT, d = s - m.mortD, inEnd = g > d, inLong = g > m.mc && g < m.mFar, segs = inEnd ? [[0, m.mc], [m.mFar, s]] : inLong ? [[0, d]] : [[0, s]];
      segs.forEach(([a, b]) => V.line([[a, g], [b, g]], { w: LW.obj }));
    }
  }
  function clipY(poly, lo, hi) {
    const half = (P, f) => { const o = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], u = f(a), v = f(b); if (u >= 0) o.push(a); if ((u >= 0) !== (v >= 0)) { const t = u / (u - v); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); return o; };
    return half(half(poly, q => q[1] - lo), q => hi - q[1]);
  }
  function s4(m) {
    const sh = new Sheet(TITLES[3]), s = m.leg, c = m.chamfer, z = m.legLen, S = pick([[z, 1.6, 9.3], [2 * s, 3.4, 6]], 2), yb = .95 + z / S;
    const face = (name, x, outerLeft) => {
      const V = sh.view(name, x, yb, S), u = v => outerLeft ? v : s - v, zt = z - m.shTop, zb = zt - m.tenW;
      V.poly([[c, 0], [s - c, 0], [s, c], [s, z], [0, z], [0, c]]);
      if (c / S > .012) { V.line([[c, 0], [c, z]], THIN); V.line([[s - c, 0], [s - c, z]], THIN); } V.line([[0, c], [s, c]], THIN);
      if (outerLeft) for (let i = 1; i < m.plies; i++) V.line([[i * m.plyT, 0], [i * m.plyT, z]], THIN);
      V.rect(Math.min(u(m.mc), u(m.mFar)), zb, m.tenT, m.tenW, { fill: '#d0d0d0' });
      const h = u(s), h2 = u(s - m.mortD); V.hid(Math.min(h, h2), zb, m.mortD, m.tenW);
      V.dimH(0, s, 0, -.28); return V;
    };
    const xA = 1.95, xB = xA + s / S + 1.55, A = face('LEG FACE A', xA, true), B = face('LEG FACE B', xB, false), zt = z - m.shTop, zb = zt - m.tenW;
    A.dimV(0, z, 0, -.95); A.dimV(zt, z, 0, -.38, { out: 'a' }); A.dimV(zb, zt, 0, -.38); A.dimV(0, zb, 0, -.38);
    B.dimV(zt, z, s, .38, { out: 'a' }); B.dimV(zb, zt, s, .38);
    if (m.plies > 1) A.leader(m.plyT, z * .42, .5, .3, 'GLUE LINE');
    B.leader(s, c / 2, .28, -.25, [`${fmt(c)} CHAMFER`, 'AT FOOT']);
    A.title(xA - .7, yb + .62, '1', 'FACE A'); sh.text(xA - .27, yb + .94, 'LONG APRON SIDE', { size: .105 });
    B.title(xB - .1, yb + .62, '2', 'FACE B'); sh.text(xB + .33, yb + .94, 'END APRON SIDE', { size: .105 });
    // Section through mortises
    const D = pick([[s, 2.2, 5.2], [s, 2.1, 5.1]], 1), dx = 7.95, dy = 1.45 + s / D, X = sh.view('LEG SECTION', dx, dy, D);
    X.poly(legSection(m), { w: LW.cut }); legPlies(X, m, .08);
    X.dimH(0, m.mc, s, .32, { out: 'a' }); X.dimH(m.mc, m.mFar, s, .32); X.dimH(m.mFar, s, s, .32); X.dimH(0, s, s, .68);
    X.dimV(0, m.mc, s, .45); X.dimV(m.mc, m.mFar, s, .45, { out: 'a' }); X.dimV(m.mFar, s, s, .45); X.dimV(0, s, 0, -.42);
    X.dimH(s - m.mortD, s, 0, -.3, { }); X.dimV(s - m.mortD, s, s, 1.08);
    X.text(s / 2 - .05, -.62 * D, 'OUTSIDE FACE, LONG SIDE OF TABLE', { a: 'm', size: .105 });
    X.leader(c / 2, c / 2, -.3, .3, `${fmt(c)} × 45° TYP`);
    X.title(dx - .5, dy + 1.0, '3', 'SECTION THROUGH MORTISES');
    // Lamination
    const lx = 13.65, LS = pick([[s, 1.2, 2.9], [m.plyT * m.plies, 1.3, 2.9]], 1), ly = 1.55 + (s + .3 * LS) / LS, G = sh.view('LEG LAYERS', lx, ly, LS);
    for (let i = 0; i < m.plies; i++) { const y = i * (m.plyT + .15 * LS); G.cut([[0, y], [s, y], [s, y + m.plyT], [0, y + m.plyT]], { ang: i % 2 ? 135 : 45 }); G.dimV(y, y + m.plyT, s, .4); }
    G.dimH(0, s, 0, -.3); G.title(lx - .3, ly + .85, '4', 'LEG LAYERS');
    sh.para(lx - .3, ly + 1.3, `Glue ${m.plies} layer${m.plies > 1 ? 's' : ''} of ${fmt(m.plyT)} stock per leg with face grain matched. Start each layer 1/4" wide and 1" long, then joint, square and trim.`, 2.75);
    // Key plan
    const ky = 6.75, kx = 8.1, kw = 5.2, kh = 1.9, q = .52, a = sh;
    a.cur = null; a.line([[kx - .25, ky - .25], [kx + kw + .25, ky - .25], [kx + kw + .25, ky + kh + .25], [kx - .25, ky + kh + .25]], { close: 1, ...PHAN });
    const mk = (x, y, fx, fy, name) => {
      const U = (u, v) => [x + (fx > 0 ? u : 1 - u) * q, y + (fy > 0 ? 1 - v : v) * q]; // u, v measured from outside faces; fy>0: outside is down
      const R = (u0, v0, u1, v1, o) => a.line([U(u0, v0), U(u1, v0), U(u1, v1), U(u0, v1)], { close: 1, ...o });
      R(0, 0, 1, 1); for (let i = 1; i < m.plies; i++) a.line([U(0, i / m.plies), U(1, i / m.plies)], THIN);
      const r = v => v / s; R(r(s - m.mortD), r(m.mc), 1, r(m.mFar), { fill: '#555', w: 0 }); R(r(m.mc), r(s - m.mortD), r(m.mFar), 1, { fill: '#555', w: 0 });
      a.text(x + (fx > 0 ? q + .12 : -.12), y + (fy > 0 ? q + .02 : .08), name, { a: fx > 0 ? 's' : 'e', bold: 1 });
    };
    mk(kx, ky, 1, -1, 'L1-B'); mk(kx + kw - q, ky, -1, -1, 'L1-A'); mk(kx, ky + kh - q, 1, 1, 'L1-A'); mk(kx + kw - q, ky + kh - q, -1, 1, 'L1-B');
    a.text(kx + kw / 2, ky + kh / 2 - .02, 'LOOKING DOWN ON THE BASE', { a: 'm', size: .105 }); a.text(kx + kw / 2, ky + kh / 2 + .15, 'FRONT IS AT THE BOTTOM', { a: 'm', size: .105 });
    a.heading(kx - .25, ky + kh + .55, '5', 'LEG POSITIONS AND HANDS', 'NOT TO SCALE');
    sh.para(13.75, ky + .3, `Make 2 legs as drawn (hand A) and 2 mirrored (hand B). Glue lines face the table ends, so the long sides show solid ${m.plies > 1 ? 'face stock' : 'stock'}. All four legs have the same mortise layout.`, 2.65);
    frame(sh, m, 3, 'AS NOTED'); return sh;
  }

  /* ---------- sheet 5 ---------- */
  function s5(m) {
    const sh = new Sheet(TITLES[4]), aw = m.apronW, at = m.apronT, tl = m.tenL, b = m.btn, c = m.chamfer;
    const S = pick([[m.longO, 1.65, 15.9], [2 * (aw + at), 5.7, 9.3]], 2);
    const draw = (mark, name, x, y0, span, sp, num) => {
      const V = sh.view(name + ' INSIDE', x + tl / S, y0 + aw / S, S), tz = m.shBot;
      V.rect(0, 0, span, aw); V.line([[0, c], [span, c]], THIN);
      for (const q of [-tl, span]) V.rect(q, tz, tl, m.tenW);
      for (const q of sp.pos) { V.rect(q - b.slotL / 2, aw - b.z0 - b.slotH, b.slotL, b.slotH, { fill: '#d0d0d0', w: .009 }); V.line([[q, aw - 1.6 * b.z0 - b.slotH - .08 * S], [q, aw + .08 * S]], CTR); }
      V.dimH(-tl, 0, aw, .3, { out: 'a' }); V.dimH(0, sp.e, aw, .3); V.dimH(sp.pos[0], sp.pos[sp.n - 1], aw, .3, { t: `${sp.n - 1} SPACE${sp.n > 2 ? 'S' : ''} AT ${fmt(sp.pitch)} = ${fmt(sp.pitch * (sp.n - 1))}` }); V.dimH(sp.pos[sp.n - 1], span, aw, .3); V.dimH(span, span + tl, aw, .3);
      V.dimH(0, span, 0, -.28, { t: `${fmt(span)} SHOULDER TO SHOULDER` }); V.dimH(-tl, span + tl, 0, -.56, { t: `${fmt(span + 2 * tl)} OVERALL` });
      V.dimV(0, aw, -tl, -.4);
      const y1 = y0 + aw / S + .95 + at / S, P = sh.view(name + ' TOP', x + tl / S, y1, S);
      P.rect(0, 0, span, at); for (const q of [-tl, span]) P.rect(q, m.tc, tl, m.tenT);
      for (const q of sp.pos) P.hid(q - b.slotL / 2, at - b.slotD, b.slotL, b.slotD);
      P.dimV(0, at, -tl, -.4, { out: 'a' });
      sh.heading(x, y1 + .35, num, `${mark} ${name}: INSIDE FACE AND TOP EDGE, MAKE 2`, 'SCALE ' + Draw.scaleName(S)); return y1 + .35;
    };
    const x = 1.15, e1 = draw('A1', 'LONG APRON', x, 1.0, m.longS, m.bLong, '1'), e2 = draw('A2', 'END APRON', x, e1 + .95, m.endS, m.bEnd, '2');
    // Tenon and slot details, placed right of the end apron
    const rx = x + Math.max(m.endO / S + .75, 0), room = 16.3 - rx, D = pick([[tl + 1.6 + at, 2.95, room], [aw, 1.8, 9.5 - e1 - .4]], 1), y = e1 + 1.0 + aw / D;
    const N = sh.view('TENON DETAIL', rx + .75 + tl / D, y, D), stub = 1.5;
    N.line([[stub, 0], [0, 0], [0, aw], [stub, aw]]); N.line([[0, c], [stub, c]], THIN); N.rect(-tl, m.shBot, tl, m.tenW); N.brk(stub, 0, stub, aw);
    N.dimV(aw - m.shTop, aw, -tl, -.35, { out: 'a' }); N.dimV(m.shBot, m.shBot + m.tenW, -tl, -.35); N.dimV(0, m.shBot, -tl, -.35, { out: 'b' }); N.dimH(-tl, 0, aw, .3);
    N.title(rx + .1, y + .62, '3', 'TENON, FACE');
    const ex = rx + .75 + (tl + stub) / D + .75, E = sh.view('TENON END', ex, y, D);
    E.poly([[c, 0], [at - c, 0], [at, c], [at, aw], [0, aw], [0, c]]); E.rect(m.tc, m.shBot, m.tenT, m.tenW); E.hid(at - b.slotD, aw - b.z0 - b.slotH, b.slotD, b.slotH);
    E.dimH(m.tc, m.tc + m.tenT, aw, .3, { out: 'a' }); E.dimH(0, at, 0, -.28, { out: 'b' }); E.dimV(aw - b.z0 - b.slotH, aw - b.z0, at, .35, { out: 'b' });
    E.dimV(aw - b.z0, aw, at, .35, { out: 'a' });
    E.title(ex - .3, y + .62, '4', 'TENON, END');
    sh.para(rx + .1, y + 1.0, `Center tenons in the thickness. Button mortises, inside face only: ${fmt(b.slotL)} long × ${fmt(b.slotH)} high × ${fmt(b.slotD)} deep, ${fmt(b.z0)} below the top edge. Chamfer both lower edges ${fmt(c)}; leave the top edge square.`, Math.min(room - .2, 5.6));
    frame(sh, m, 4, 'AS NOTED'); return sh;
  }

  /* ---------- sheet 6 ---------- */
  function s6(m) {
    const sh = new Sheet(TITLES[5]), s = m.leg, at = m.apronT, aw = m.apronW, sb = m.setback, tl = m.tenL, c = m.chamfer, b = m.btn, T = m.topT, mc = m.mc, mf = m.mFar;
    // Plan section at a leg
    const st = 1.6, D = pick([[s + st, 1.45, 6.3], [s + st, 1.9, 8.9]], 1), ox = 1.35, oy = 1.1 + (s + st) / D, J = sh.view('LEG AND APRON PLAN SECTION', ox, oy, D);
    J.poly(legSection(m), { w: LW.cut }); legPlies(J, m, .08);
    const ap = f => [[s - tl, mc], [s, mc], [s, sb], [s + st, sb], [s + st, sb + at], [s, sb + at], [s, mf], [s - tl, mf]].map(f);
    J.cut(ap(q => q), { ang: 20, sp: .055 }); J.cut(ap(([x, y]) => [y, x]), { ang: 70, sp: .055 });
    J.brk(s + st, sb, s + st, sb + at); J.brk(sb, s + st, sb + at, s + st);
    J.dimH(0, s, 0, -.32); J.dimH(s - tl, s, 0, -.66); J.dimV(0, sb, s + st, .3, { out: 'b' }); J.dimV(sb, sb + at, s + st, .3); J.dimV(mc, mf, s, .55 + 0, { noext: 1, out: 'b' }); 
    J.dimH(0, sb, s + st * .72, 0, { noext: 1, out: 'a' }); 
    J.text(s + st * .55, sb + at + .1 * D, 'LONG APRON', { a: 'm', size: .11 }); J.text(sb + at + .1 * D, s + st * .6, 'END APRON', { size: .11 });
    J.leader(s - m.mortD + 1 / 32, mc + m.tenT * .8, 1.75 * 1 / 1 + (m.mortD) / D, -(s - mc) / D - .25, ['1/16" GLUE SPACE', 'BOTH MORTISES']);
    J.title(.85, oy + 1.15, '1', 'LEG AND APRON JOINT, PLAN SECTION');
    // Vertical section at a button
    const a0 = m.ovSide + sb, yL = Math.max(0, m.ovSide - .4), yR = a0 + at + b.gap + b.body + .6, D2 = pick([[yR - yL, 1.2, 5.4], [T + aw, 2.3, 9]], 1), bx = 7.85, by = 1.25 + T / D2;
    const V = sh.view('TOP FASTENING SECTION', bx - yL / D2, by, D2), f = b.draw;
    V.rect(m.ovSide, -aw - .7, s, aw + .7, { w: 0, fill: '#fff' }); V.line([[m.ovSide, 0], [m.ovSide, -aw - .7]], THIN); V.line([[m.ovSide + s, 0], [m.ovSide + s, -aw - .7]], THIN); V.brk(m.ovSide, -aw - .7, m.ovSide + s, -aw - .7);
    V.cut([[yL, 0], [yR, 0], [yR, T], [yL, T]], { ang: 45 }); V.brk(yL, 0, yL, T); V.brk(yR, 0, yR, T);
    const i = a0 + at, sz = -b.z0, sl = sz - b.slotH;
    V.cut([[a0 + c, -aw], [i - c, -aw], [i, -aw + c], [i, sl], [i - b.slotD, sl], [i - b.slotD, sz], [i, sz], [i, 0], [a0, 0], [a0, -aw + c]], { ang: 135 });
    const g = i + b.gap, bt = -f - b.th;
    V.cut([[g, -f], [g + b.body, -f], [g + b.body, bt], [g - b.tongue, bt], [g - b.tongue, sz], [g, sz]], { ang: 10, sp: .05 });
    const sx = g + b.body / 2, r = .085; V.poly([[sx - .16, bt], [sx + .16, bt], [sx + r, bt + .12], [sx + r, bt + b.screw - .2], [sx, bt + b.screw], [sx - r, bt + b.screw - .2], [sx - r, bt + .12]], { fill: '#fff', w: .01 });
    for (let k = bt + .5; k < bt + b.screw - .2; k += .09) V.line([[sx - r, k], [sx + r, k + .05]], THIN);
    V.dimV(0, T, yR, .32); V.dimH(m.ovSide, a0, -aw - .35, 0, { noext: 1, out: 'a' }); V.dimV(-aw, 0, a0, -.4, { });
    V.dimH(i - b.slotD, i, -aw, -.62, {}); V.dimH(i, g, T, .3, { out: 'b', t: `${fmt(b.gap)} GAP AT ASSEMBLY` });
    V.leader(sx, bt, .25, .45, [`#8 × ${fmt(b.screw)} WOOD SCREW`, 'THROUGH CLEARANCE HOLE']);
    V.text(yL + .1, T / 2 - .04, 'TOP', { bg: 1, bold: 1 }); V.text((a0 + i) / 2, -aw * .62, 'APRON', { bg: 1, a: 'm', bold: 1 }); V.text(m.ovSide + s - .1, -aw - .5, 'LEG BEYOND', { a: 'e', size: .1, bg: 1 });
    V.title(7.6, by + (aw + .7) / D2 + .55, '2', 'TOP FASTENING AT LONG APRON');
    sh.para(8.03, by + (aw + .7) / D2 + .98, `${m.btnQty} buttons: ${m.bLong.n} per long apron, ${m.bEnd.n} per end apron. Each button bears on the upper cheek of its mortise and draws the top down.`, 4.7);
    // Exploded joint
    const zz = aw + 2.6, e = tl + 1.4, it = [], Y = 10; // back-left corner leg, so both inner faces show
    it.push(isoLeg(m, 0, Y - s, 0, zz, 1, -1, c));
    it.push(...isoApron(m, 'x', s + e, 4, Y - sb, -1, zz, [1, 0]), ...isoApron(m, 'y', Y - s - e - 4, 4, sb, 1, zz, [0, 1])); byDepth(it);
    drawIso(sh, it, 13.15, .7, 3.25, 3.9); sh.heading(13.2, 4.95, '3', 'EXPLODED JOINT', 'NOT TO SCALE');
    // Button
    const U = pick([[b.body + b.tongue, .85, 3.1], [b.w + b.th, 2.1, 4.2]], 1), px = 13.4, py = 6.05 + b.w / U, B = sh.view('BUTTON PLAN', px + b.tongue / U, py, U);
    B.rect(-b.tongue, 0, b.tongue + b.body, b.w); B.line([[0, 0], [0, b.w]]); B.in(q => { const [cx, cy] = B.p(b.body / 2, b.w / 2); q.push({ k: 'c', x: cx, y: cy, r: .09 / U, w: .009, layer: 'OBJECT' }); });
    B.dimH(-b.tongue, 0, b.w, .28); B.dimH(0, b.body, b.w, .28); B.dimV(0, b.w, b.body, .38);
    const qy = py + .4 + b.th / U, Q = sh.view('BUTTON SIDE', px + b.tongue / U, qy, U);
    Q.poly([[-b.tongue, 0], [b.body, 0], [b.body, b.th], [0, b.th], [0, b.tt], [-b.tongue, b.tt]]); Q.dimV(0, b.th, b.body, .38);
    Q.title(13.2, qy + .65, '4', `TOP BUTTON, MAKE ${m.btnQty}`);
    sh.para(13.2, qy + 1.02, `Tongue ${fmt(b.tt)} thick. Grain runs along the tongue.`, 3.2);
    frame(sh, m, 5, 'AS NOTED'); return sh;
  }

  /* ---------- sheet 7 ---------- */
  function s7(m) {
    const sh = new Sheet(TITLES[6]), cl = Model.cutList(m); let y = 1.0; const x = .75;
    sh.text(x, y, 'CUT LIST', { size: .18, bold: 1 }); y += .36;
    const cols = [['MARK', 0], ['PART', .7], ['QTY', 2.3, 'e'], ['FINISHED T × W × L', 2.65], ['ROUGH W × L', 5.15], ['STOCK', 7.0], ['BD FT', 8.35, 'e'], ['NOTES', 8.75]];
    cols.forEach(([t, dx, a]) => sh.text(x + dx, y, t, { size: .11, bold: 1, a: a || 's' })); sh.line([[x, y + .08], [16.25, y + .08]], { w: .014 });
    for (const r of cl.rows) {
      y += .32; const v = [r.mark, r.part, r.qty, r.dia ? `Ø${r.dia} × ${r.len}` : `${frac(r.t)} × ${frac(r.w)} × ${frac(r.l)}`, r.rw ? `${frac(r.rw)} × ${frac(r.rl)}` : '—', r.quarter || 'Offcuts', r.bf ? r.bf.toFixed(1) : '—', r.note];
      cols.forEach(([, dx, a], i) => sh.text(x + dx, y, v[i], { size: .13, a: a || 's', bold: i === 0 })); sh.line([[x, y + .1], [16.25, y + .1]], { w: .004 });
    }
    sh.text(x, y + .32, 'Finished lengths include tenons. Trim to final length from the drawings, not from the rough size.', { size: .11 });
    const y0 = y + .85; y = y0;
    sh.text(x, y, 'LUMBER TO BUY', { size: .18, bold: 1 });
    for (const l of cl.lumber) { y += .29; sh.text(x, y, `${m.species}, ${l.q}`, { size: .13 }); sh.text(x + 3.6, y, `${l.buy} bd ft`, { size: .13, bold: 1, a: 'e' }); sh.line([[x, y + .08], [x + 3.6, y + .08]], { w: .004 }); }
    y = sh.para(x, y + .3, `Includes ${m.waste}% waste. Stock thickness is the nominal rough size that planes to the finished size. Pick boards long enough for the ${frac(m.boardL + 2)}" top parts.`, 3.6, { size: .11 }) + .3;
    sh.text(x, y, 'HARDWARE AND SUPPLIES', { size: .18, bold: 1 });
    for (const [a, b] of [[`#8 × ${fmt(m.btn.screw)} wood screws`, String(m.btnQty)], ...(m.dowQty ? [[`Fluted dowels, ${m.dowName}`, String(m.dowQty)]] : []), ...(m.bb ? [[`Hardwood pins, Ø${fmt(m.bb.pin)} × ${fmt(m.bb.pinL)}`, String(m.bb.pins)]] : []), ['Wood glue, extended open time', '1 bottle'], ['Clamps for top glue-up', String(2 * Math.ceil(m.topL / 18) - 1)], ['Finish', 'To choice']]) { y += .29; sh.text(x, y, a, { size: .13 }); sh.text(x + 3.6, y, b, { size: .13, bold: 1, a: 'e' }); sh.line([[x, y + .08], [x + 3.6, y + .08]], { w: .004 }); }
    const steps = [
      `Rough cut all parts and let them rest. Mill to finished thickness: ${fmt(m.topT)} top, ${fmt(m.plyT)} leg layers, ${fmt(m.apronT)} aprons.`,
      `Glue up four leg blanks. Square them to ${frac(m.leg)} × ${frac(m.leg)} and trim to ${fmt(m.legLen)}. Mark hands and faces A and B.`,
      `Mortise the legs ${fmt(m.mortD)} deep, ${fmt(m.tenT)} wide and ${fmt(m.tenW)} long, starting ${fmt(m.shTop)} below the top.`,
      `Cut the aprons to overall length. Cut tenons ${fmt(m.tenT)} × ${fmt(m.tenW)} × ${fmt(m.tenL)} and test each one in its mortise.`,
      `Cut the button mortises in the inside faces of the aprons. Chamfer the legs, feet and lower apron edges.`,
      'Dry fit the base. Check that it is square, flat on the floor and tight at every shoulder.',
      'Glue the two end frames. When cured, glue in the long aprons and compare the diagonals.',
      ...(m.nb > 1 ? [`Joint the top boards to ${fmt(m.bw)}. Mark the pair centers across each joint. Set the T32540 to ${fmt(m.topT / 2)} high and ${fmt(m.holeD)} deep, drill with its fence on the top face of every board, and dry fit all ${m.dowQty} dowels.`, m.bb ? `Glue the full board edges and dowels in stages, keeping the panel flat. Flatten and trim to ${fmt(m.boardL)}.` : 'Glue the full board edges and dowels in stages, keeping the panel flat. Flatten, trim to length and chamfer all edges and corners.'] : [m.bb ? `Flatten the top and trim it to ${fmt(m.boardL)}.` : 'Flatten the top, trim it to length and chamfer all edges and corners.']),
      ...(m.bb ? [`Mortise the breadboards, then cut the panel tongue and tenons to fit (sheet 8). Glue the center tenon only, pin every tenon from below, and chamfer the finished top.`] : []),
      `Finish all parts, center the top on the base and fix it with ${m.btnQty} buttons. Set each long-apron button with a ${fmt(m.btn.gap)} gap.`,
    ];
    y = y0; const cx = 5.5; sh.text(cx, y, 'BUILD SEQUENCE', { size: .18, bold: 1 }); y += .33;
    const half = Math.ceil(steps.length / 2), yS = y;
    steps.forEach((t, i) => { const X = cx + (i >= half ? 5.5 : 0); if (i === half) y = yS; sh.text(X, y, i + 1 + '.', { size: .13, bold: 1 }); y = sh.para(X + .32, y, t, 4.8, { size: .13 }) + .13; });
    frame(sh, m, 6, 'NONE'); return sh;
  }

  /* ---------- sheet 8, breadboard ends only ---------- */
  function s8(m) {
    const sh = new Sheet(BBT), k = m.bb, { topW: W, topT: T, chamfer: c } = m, ph = 3, x = 1.9, mid = (k.n - 1) / 2;
    const S = pick([[W, 2.4, 15.9]], 4), zt = (T - k.tt) / 2, zb = zt + k.tt, last = k.pos[k.n - 1];
    const slot = (V, cx, cy, len, o) => { const r = k.pin / 2, h = len / 2 - r, p = []; for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + Math.PI * i / 12; p.push([cx + h + r * Math.cos(a), cy + r * Math.sin(a)]); } for (let i = 0; i <= 12; i++) { const a = Math.PI / 2 + Math.PI * i / 12; p.push([cx - h + r * Math.cos(a), cy + r * Math.sin(a)]); } V.poly(p, o); };
    // Panel end
    const y1 = 1.75 + (ph + k.tenL) / S, A = sh.view('PANEL END', x, y1, S), prof = [[k.set, ph]];
    k.pos.forEach((q, i) => { const a = q - k.tw / 2, b = q + k.tw / 2; if (i) prof.push([a, ph + k.hd]); prof.push([a, ph + k.tenL], [b, ph + k.tenL]); if (i < k.n - 1) prof.push([b, ph + k.hd]); });
    prof.push([W - k.set, ph]);
    A.line([[0, 0], [0, ph], [W, ph], [W, 0]]); A.line(prof); A.brk(0, 0, W, 0);
    for (let i = 1; i < m.nb; i++) A.line([[i * m.bw, 0], [i * m.bw, ph]], THIN);
    k.pos.forEach((q, i) => { slot(A, q, ph + k.pinX, i === mid ? k.pin : k.slot, { w: .009 }); A.line([[q, ph - .1 * S], [q, ph + k.tenL + .1 * S]], CTR); });
    A.text(k.pos[mid] + .12 * S, ph - .28 * S, 'GLUE THIS TENON ONLY', { bg: 1, bold: 1, size: .11 });
    const yt = ph + k.tenL; A.dimH(0, k.set, yt, .3, { out: 'a' }); A.dimH(k.pos[mid] - k.tw / 2, k.pos[mid] + k.tw / 2, yt, .3, { t: fmt(k.tw) + ' TYP' });
    A.dimH(0, k.c0, yt, .62); A.dimH(k.c0, last, yt, .62, { t: `${k.n - 1} SPACES AT ${fmt(k.pitch)} = ${fmt(last - k.c0)}` }); A.dimH(last, W, yt, .62); A.dimH(0, W, yt, .94);
    A.dimV(ph, ph + k.hd, W, .45, { out: 'b' }); A.dimV(ph, yt, W, .95);
    A.title(x, y1 + .4, '1', 'PANEL END, TONGUE AND TENONS, BOTH ENDS');
    // Breadboard inner edge
    const y2 = y1 + 1.65 + T / S, B = sh.view('BREADBOARD INNER EDGE', x, y2, S);
    B.rect(0, 0, W, T); B.rect(k.gs, zt, W - 2 * k.gs, k.tt, { fill: '#dcdcdc', w: .009 });
    k.pos.forEach((q, i) => { const h = k.tw / 2 + (i === mid ? 0 : k.cl); B.rect(q - h, zt, 2 * h, k.tt, { fill: '#777', w: .009 }); });
    B.dimH(0, k.gs, T, .3, { out: 'a' }); B.dimH(k.gs, k.gs + k.tw + 2 * k.cl, T, .3); B.dimH(k.pos[mid] - k.tw / 2, k.pos[mid] + k.tw / 2, T, .3); B.dimH(k.gs, W - k.gs, T, .62, { t: `${fmt(W - 2 * k.gs)} STOPPED GROOVE` }); B.dimV(0, T, W, .45, { out: 'b' });
    B.title(x, y2 + .4, '2', 'BREADBOARD, INNER EDGE, MAKE 2');
    // Section through a tenon
    const st = 1.5, top = y2 + .62, D = pick([[k.w + st, 1.5, 6.1], [T, 1.75, 9.75 - top]], 1), y3 = top + .7 + T / D, x3 = 1.6, C = sh.view('SECTION THROUGH TENON', x3 + st / D, y3, D);
    C.cut([[0, 0], [k.w - c, 0], [k.w, c], [k.w, T - c], [k.w - c, T], [0, T], [0, zb], [k.mortD, zb], [k.mortD, zt], [0, zt]], { ang: 45 });
    C.cut([[-st, 0], [0, 0], [0, zt], [k.tenL, zt], [k.tenL, zb], [0, zb], [0, T], [-st, T]], { ang: 10, sp: .06 }); C.brk(-st, 0, -st, T);
    C.poly([[k.pinX - k.pin / 2, 0], [k.pinX + k.pin / 2, 0], [k.pinX + k.pin / 2, k.pinL], [k.pinX - k.pin / 2, k.pinL]], { fill: '#fff' }); C.line([[k.pinX, -.08 * D], [k.pinX, k.pinL + .08 * D]], CTR);
    C.dimH(0, k.tenL, T, .3); C.dimV(zt, zb, -st, -.4); C.dimV(0, T, k.w, .4); C.dimH(0, k.pinX, 0, -.3, { out: 'a' }); C.dimH(0, k.w, 0, -.6);
    C.leader(k.pinX + k.pin / 4, .04, .5, .26, `Ø${fmt(k.pin)} PIN, ${fmt(k.pinL)} DEEP`);
    C.title(1.2, y3 + .85, '3', 'SECTION THROUGH TENON');
    // Outer tenon in its mortise
    const h = k.tw / 2 + k.cl, ex = h + .75, K = pick([[ex + h, 1.7, 5.2], [k.mortD + .75, 1.75, 9.75 - top]], 1), y4 = top + .7 + (k.mortD + .5) / K, G = sh.view('OUTER TENON', 7.6 + h / K, y4, K);
    G.line([[ex, k.hd + 1 / 16], [h, k.hd + 1 / 16], [h, k.mortD], [-h, k.mortD], [-h, 0]]); G.line([[ex, k.hd], [k.tw / 2, k.hd], [k.tw / 2, k.tenL], [-k.tw / 2, k.tenL], [-k.tw / 2, 0]]); G.line([[-h - .4, 0], [ex, 0]]); G.brk(ex, 0, ex, k.mortD);
    slot(G, 0, k.pinX, k.slot, { w: .012 }); G.circ(0, k.pinX, k.pin / 2, { fill: '#999' });
    G.dimH(-h, -k.tw / 2, k.mortD, .3, { out: 'a' }); G.dimH(-k.tw / 2, k.tw / 2, k.mortD, .3); G.dimH(k.tw / 2, h, k.mortD, .3, { out: 'b' }); G.dimH(-k.slot / 2, k.slot / 2, 0, -.3, { out: 'b', t: `${fmt(k.slot)} SLOT` }); G.dimV(0, k.pinX, -h, -.35, { out: 'b' });
    G.title(7.2, y4 + .85, '4', 'OUTER TENON IN ITS MORTISE');
    // Notes
    let y = top + .1; const nx = 12.4, nw = 3.95; sh.text(nx, y, 'BREADBOARD NOTES', { size: .15, bold: 1 }); y += .26;
    [`Tongue and tenons are ${fmt(k.tt)} thick, centered. Tenons are ${fmt(k.tenL)} long; the tongue between them is ${fmt(k.hd)}.`,
     `Cut mortises ${fmt(k.mortD)} deep and the groove ${fmt(k.hd + 1 / 16)} deep. Mortise centers match the tenons.`,
     `Fit the center mortise tight at ${fmt(k.tw)}. Make the others ${fmt(k.tw + 2 * k.cl)} long, for ${fmt(k.cl)} clearance each side.`,
     'Glue the center tenon only. Keep glue out of the groove and the other mortises.',
     `Pin every tenon from below, stopping 1/4" under the top face. Drill a round hole in the center tenon and ${fmt(k.slot)} slots in the rest. Offset the tenon holes 1/32" toward the shoulder to pull the joint tight.`,
    ].forEach((t, i) => { sh.text(nx, y, i + 1 + '.', { bold: 1 }); y = sh.para(nx + .25, y, t, nw - .25) + .07; });
    frame(sh, m, 7, 'AS NOTED'); return sh;
  }

  window.Sheets = { titles, all: m => [s1, s2, s3, s4, s5, s6, s7, ...(m.bb ? [s8] : [])].map(f => f(m)) };
})();
