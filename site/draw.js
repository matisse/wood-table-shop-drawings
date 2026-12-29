/* Display list on a 17 x 11 in sheet (paper inches, y down) with SVG, PDF and DXF output. */
(function () {
  const W = 17, H = 11, FF = 'ShopSansC';
  const ctx = document.createElement('canvas').getContext('2d');
  const tw = (s, size, bold) => { ctx.font = `${bold ? 600 : 400} 100px ${FF}`; return ctx.measureText(s).width / 100 * size; };
  const LW = { cut: 0.024, obj: 0.016, thin: 0.007, hid: 0.009, hatch: 0.0045, dim: 0.006 };
  const DASH = { hid: [0.075, 0.04], ctr: [0.22, 0.04, 0.05, 0.04], phan: [0.25, 0.04, 0.05, 0.04, 0.05, 0.04] };
  const SCALES = [[0.5, '2:1'], [1, 'FULL SIZE'], [2, '6" = 1\'-0" (1:2)'], [4, '3" = 1\'-0" (1:4)'], [6, '2" = 1\'-0" (1:6)'], [8, '1-1/2" = 1\'-0" (1:8)'], [12, '1" = 1\'-0" (1:12)'], [16, '3/4" = 1\'-0" (1:16)'], [24, '1/2" = 1\'-0" (1:24)'], [32, '3/8" = 1\'-0" (1:32)'], [48, '1/4" = 1\'-0" (1:48)'], [96, '1/8" = 1\'-0" (1:96)']];
  // Largest standard scale where each [model size, paper allowance, paper space] fits.
  const pick = (reqs, min = 1) => (SCALES.find(([s]) => s >= min && reqs.every(([mod, pad, space]) => mod / s + pad <= space + 1e-6)) || SCALES[SCALES.length - 1])[0];
  const scaleName = s => (SCALES.find(x => x[0] === s) || [0, 'NOT TO SCALE'])[1];

  class Sheet {
    constructor(title) { this.title = title; this.prims = []; this.views = []; this.cur = null; }
    push(o) { o.view = this.cur; this.prims.push(o); return this; }
    line(pts, o = {}) { return this.push({ k: 'l', pts, w: LW.obj, layer: 'OBJECT', ...o }); }
    text(x, y, s, o = {}) {
      s = String(s); const size = o.size || 0.12;
      const width = tw(s, size, o.bold), a = o.a || 's';
      if (o.bg) {
        const x0 = x - (a === 'm' ? width / 2 : a === 'e' ? width : 0);
        this.push({ k: 'l', pts: [[x0 - .03, y - size * .82], [x0 + width + .03, y - size * .82], [x0 + width + .03, y + size * .18], [x0 - .03, y + size * .18]], close: 1, fill: '#fff', w: 0, layer: 'MASK' });
      }
      return this.push({ k: 't', x, y, s, size, a, bold: o.bold, width, layer: o.layer || 'TEXT' });
    }
    // Wrapped paragraph; returns the y of the next line
    para(x, y, s, width, o = {}) {
      const size = o.size || 0.12, lh = size * 1.38; let ln = '';
      const out = [];
      for (const word of s.split(' ')) { const t = ln ? ln + ' ' + word : word; if (tw(t, size, o.bold) > width && ln) { out.push(ln); ln = word; } else ln = t; }
      out.push(ln); out.forEach((l, i) => this.text(x, y + i * lh, l, o)); return y + out.length * lh;
    }
    hatch(loops, o = {}) {
      const sp = o.sp || 0.07, ang = (o.ang ?? 45) * Math.PI / 180, c = Math.cos(ang), s = Math.sin(ang);
      const R = loops.map(l => l.map(([x, y]) => [x * c + y * s, -x * s + y * c]));
      const ys = R.flat().map(p => p[1]), segs = [];
      for (let y = Math.ceil(Math.min(...ys) / sp) * sp + 1e-4; y < Math.max(...ys); y += sp) {
        const xs = [];
        for (const l of R) l.forEach((p, i) => { const q = l[(i + 1) % l.length]; if ((p[1] > y) !== (q[1] > y)) xs.push(p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0])); });
        xs.sort((a, b) => a - b);
        for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > 0.01) segs.push([[xs[i] * c - y * s, xs[i] * s + y * c], [xs[i + 1] * c - y * s, xs[i + 1] * s + y * c]]);
      }
      segs.forEach(g => this.line(g, { w: LW.hatch, layer: 'HATCH' })); return this;
    }
    arrow(x, y, ang) {
      const L = 0.1, h = 0.018, c = Math.cos(ang), s = Math.sin(ang), q = (a, b) => [x - a * c - b * s, y - a * s + b * c];
      this.line([[x, y], q(L, h), q(L, -h)], { close: 1, fill: '#111', w: 0, layer: 'DIM', solid: 1 });
    }
    heading(x, y, num, name, scale) {
      const r = 0.17;
      this.push({ k: 'c', x: x + r, y, r, w: LW.obj, layer: 'TEXT' });
      this.text(x + r, y + .055, num, { size: .16, a: 'm', bold: 1 });
      this.text(x + .43, y - .03, name, { size: .15, bold: 1 });
      this.line([[x + .43, y + .025], [x + .43 + Math.max(1.2, tw(name, .15, 1)), y + .025]], { w: LW.thin, layer: 'TEXT' });
      this.text(x + .43, y + .16, scale, { size: .105 });
    }
    view(name, ox, oy, s) { const v = new View(this, name, ox, oy, s); this.views.push(v); return v; }
  }

  // A scaled orthographic view. Model y points up.
  class View {
    constructor(sh, name, ox, oy, s) { Object.assign(this, { sh, name, ox, oy, s }); }
    p(x, y) { return [this.ox + x / this.s, this.oy - y / this.s]; }
    in(fn) { const c = this.sh.cur; this.sh.cur = this; fn(this.sh); this.sh.cur = c; return this; }
    line(pts, o) { return this.in(s => s.line(pts.map(q => this.p(...q)), o)); }
    poly(pts, o) { return this.line(pts, { close: 1, ...o }); }
    rect(x, y, w, h, o) { return this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], o); }
    hid(x, y, w, h) { return this.rect(x, y, w, h, { w: LW.hid, dash: DASH.hid, layer: 'HIDDEN' }); }
    circ(x, y, r, o) { return this.in(s => { const [a, b] = this.p(x, y); s.push({ k: 'c', x: a, y: b, r: r / this.s, w: LW.obj, layer: 'OBJECT', ...o }); }); }
    cut(pts, o = {}) { this.poly(pts, { w: LW.cut, fill: '#fff' }); return this.in(s => s.hatch([pts.map(q => this.p(...q))], o)); }
    text(x, y, t, o) { return this.in(s => s.text(...this.p(x, y), t, o)); }
    title(x, y, num, name) { this.sh.heading(x, y, num, name, 'SCALE ' + scaleName(this.s)); return this; }
    brk(x1, y1, x2, y2) { // break line
      const [ax, ay] = this.p(x1, y1), [bx, by] = this.p(x2, y2), d = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / d, uy = (by - ay) / d, z = .06, e = .1;
      const q = (t, n) => [ax + ux * t - uy * n, ay + uy * t + ux * n], m = d / 2;
      return this.in(s => s.line([q(-e, 0), q(m - z, 0), q(m - z / 3, z * 1.6), q(m + z / 3, -z * 1.6), q(m + z, 0), q(d + e, 0)], { w: LW.thin, layer: 'BREAK' }));
    }
    dimH(x1, x2, yRef, off, o = {}) { return this._dim(this.p(x1, yRef), this.p(x2, yRef), off, o, o.t || Model.fmt(Math.abs(x2 - x1)), 0); }
    dimV(y1, y2, xRef, off, o = {}) { return this._dim(this.p(xRef, y1), this.p(xRef, y2), off, o, o.t || Model.fmt(Math.abs(y2 - y1)), 1); }
    // off: paper offset; H positive is up, V positive is right. o.out: 'a' (left/top) or 'b' (right/bottom) for tight dims
    _dim(A, B, off, o, label, vert) {
      return this.in(s => {
        const T = (a, b) => vert ? [b, a] : [a, b], i = vert ? 1 : 0, sz = .12;
        let a = Math.min(A[i], B[i]), b = Math.max(A[i], B[i]);
        const ref = A[1 - i], pos = ref + (vert ? off : -off), dir = Math.sign(pos - ref) || 1;
        const ln = (p, q) => s.line([p, q], { w: LW.dim, layer: 'DIM' });
        if (!o.noext) for (const e of [a, b]) ln(T(e, ref + dir * .05), T(e, pos + dir * .05));
        const w = tw(label, sz), need = (vert ? sz : w) + .28, ang = vert ? Math.PI / 2 : 0;
        const put = (c, an) => vert ? s.text(pos + (o.dx || 0), c + .042, label, { size: sz, a: o.ta || 'm', bg: 1, layer: 'DIM' }) : s.text(c, pos + .042, label, { size: sz, a: an, bg: 1, layer: 'DIM' });
        if (b - a >= need) { ln(T(a, pos), T(b, pos)); s.arrow(...T(a, pos), ang + Math.PI); s.arrow(...T(b, pos), ang); put((a + b) / 2, 'm'); }
        else {
          const t = .2; s.arrow(...T(a, pos), ang); s.arrow(...T(b, pos), ang + Math.PI);
          ln(T(a - t, pos), T(a, pos)); ln(T(b, pos), T(b + t, pos));
          if (o.out === 'a') put(vert ? a - t - .07 : a - t - .04, 'e'); else put(vert ? b + t + .07 : b + t + .04, 's');
        }
      });
    }
    leader(x, y, dx, dy, lines, o = {}) {
      return this.in(s => {
        const [px, py] = this.p(x, y), ex = px + dx, ey = py + dy, d = o.dir || Math.sign(dx) || 1; lines = [].concat(lines);
        s.line([[px, py], [ex, ey], [ex + d * .12, ey]], { w: LW.dim, layer: 'DIM' });
        s.arrow(px, py, Math.atan2(py - ey, px - ex));
        lines.forEach((t, i) => s.text(ex + d * .16, ey + .042 + i * .16, t, { a: d > 0 ? 's' : 'e', bg: 1, layer: 'DIM' }));
      });
    }
  }

  /* ---------- output ---------- */
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const n = x => +x.toFixed(4);
  function toSVG(sh, label) {
    let h = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label || sh.title)}"><rect width="${W}" height="${H}" fill="#fff"/>`;
    for (const p of sh.prims) {
      if (p.k === 'l') h += `<path d="M${p.pts.map(q => n(q[0]) + ' ' + n(q[1])).join('L')}${p.close ? 'Z' : ''}" fill="${p.fill || 'none'}"${p.w ? ` stroke="#111" stroke-width="${p.w}" stroke-linejoin="round" stroke-linecap="round"` : ''}${p.dash ? ` stroke-dasharray="${p.dash.join(' ')}"` : ''}/>`;
      else if (p.k === 'c') h += `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="${p.r}" fill="${p.fill || 'none'}" stroke="#111" stroke-width="${p.w}"/>`;
      else h += `<text x="${n(p.x)}" y="${n(p.y)}" font-size="${p.size}" font-family="${FF}, sans-serif" font-weight="${p.bold ? 600 : 400}" text-anchor="${{ s: 'start', m: 'middle', e: 'end' }[p.a]}" fill="#111">${esc(p.s)}</text>`;
    }
    return h + '</svg>';
  }

  function toPDF(sheets, meta) {
    const doc = new jspdf.jsPDF({ orientation: 'landscape', unit: 'in', format: [W, H], compress: true });
    doc.addFileToVFS('r.ttf', FONT_DATA.regular); doc.addFont('r.ttf', 'P', 'normal');
    doc.addFileToVFS('b.ttf', FONT_DATA.bold); doc.addFont('b.ttf', 'P', 'bold');
    doc.setProperties({ title: meta.title, subject: 'Shop drawings', author: meta.author || '' });
    doc.setDrawColor(17); doc.setTextColor(17); doc.setLineJoin('round'); doc.setLineCap('round');
    sheets.forEach((sh, i) => {
      if (i) doc.addPage([W, H], 'landscape');
      doc.setDrawColor(17); doc.setTextColor(17);
      for (const p of sh.prims) {
        if (p.k === 't') { doc.setFont('P', p.bold ? 'bold' : 'normal'); doc.setFontSize(p.size * 72); doc.text(p.s, p.x - (p.a === 'm' ? p.width / 2 : p.a === 'e' ? p.width : 0), p.y); continue; }
        if (p.w) doc.setLineWidth(p.w);
        if (p.k === 'c') { doc.setLineDashPattern([], 0); if (p.fill) doc.setFillColor(p.fill === '#fff' ? '#ffffff' : p.fill); doc.circle(p.x, p.y, p.r, p.fill ? 'FD' : 'S'); continue; }
        doc.setLineDashPattern(p.dash || [], 0);
        if (p.fill) doc.setFillColor(p.fill === '#fff' ? '#ffffff' : p.fill);
        doc.lines(p.pts.slice(1).map((q, j) => [q[0] - p.pts[j][0], q[1] - p.pts[j][1]]), p.pts[0][0], p.pts[0][1], [1, 1], p.fill ? (p.w ? 'FD' : 'F') : 'S', !!p.close);
      }
    });
    return doc.output('blob');
  }

  // R12 DXF: every orthographic view at 1:1 in inches, one row per sheet.
  function toDXF(sheets) {
    const o = [], g = (...a) => { for (let i = 0; i < a.length; i += 2) o.push(a[i], a[i + 1]); }, f = x => x.toFixed(5);
    const layers = { OBJECT: [7, 'CONTINUOUS'], HIDDEN: [3, 'HIDDEN'], HATCH: [8, 'CONTINUOUS'], DIM: [1, 'CONTINUOUS'], TEXT: [2, 'CONTINUOUS'], CENTER: [4, 'CENTER'], BREAK: [8, 'CONTINUOUS'] };
    g(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 1, 0, 'ENDSEC', 0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LTYPE', 70, 3);
    g(0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid', 72, 65, 73, 0, 40, '0.0');
    g(0, 'LTYPE', 2, 'HIDDEN', 70, 0, 3, 'Hidden', 72, 65, 73, 2, 40, '0.375', 49, '0.25', 49, '-0.125');
    g(0, 'LTYPE', 2, 'CENTER', 70, 0, 3, 'Center', 72, 65, 73, 4, 40, '2.0', 49, '1.25', 49, '-0.25', 49, '0.25', 49, '-0.25');
    g(0, 'ENDTAB', 0, 'TABLE', 2, 'LAYER', 70, 7);
    for (const [k, [c, lt]] of Object.entries(layers)) g(0, 'LAYER', 2, k, 70, 0, 62, c, 6, lt);
    g(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
    const asc = s => s.replace(/×/g, 'x').replace(/°/g, '%%d').replace(/±/g, '%%p').replace(/≈/g, '~').replace(/Ø/g, '%%c').replace(/[–—]/g, '-').replace(/[^\x20-\x7e]/g, '');
    let rowTop = 0;
    for (const sh of sheets) {
      let cx = 0, low = 0;
      for (const v of sh.views) {
        const ps = sh.prims.filter(p => p.view === v && p.layer !== 'MASK'); if (!ps.length) continue;
        const M = ([x, y]) => [(x - v.ox) * v.s, (v.oy - y) * v.s];
        const all = ps.flatMap(p => p.k === 'l' ? p.pts.map(M) : p.k === 't' ? [M([p.x - (p.a === 'e' ? p.width : p.a === 'm' ? p.width / 2 : 0), p.y]), M([p.x + (p.a === 's' ? p.width : p.a === 'm' ? p.width / 2 : 0), p.y - p.size])] : []);
        const xs = all.map(q => q[0]), ys = all.map(q => q[1]), dx = cx - Math.min(...xs), dy = rowTop - Math.max(...ys) - 6;
        const Q = q => { const [x, y] = M(q); return [f(x + dx), f(y + dy)]; };
        g(0, 'TEXT', 8, 'TEXT', 10, f(cx), 20, f(rowTop), 40, 1.5, 1, asc(v.name));
        for (const p of ps) {
          if (p.k === 't') { const q = Q([p.x, p.y]); g(0, 'TEXT', 8, p.layer, 10, q[0], 20, q[1], 40, f(p.size * .72 * v.s), 1, asc(p.s)); if (p.a !== 's') g(72, p.a === 'm' ? 1 : 2, 11, q[0], 21, q[1]); }
          else if (p.k === 'c') { const q = Q([p.x, p.y]); g(0, 'CIRCLE', 8, p.layer, 10, q[0], 20, q[1], 40, f(p.r * v.s)); }
          else if (p.solid) { const [a, b, c] = p.pts.map(Q); g(0, 'SOLID', 8, p.layer, 10, a[0], 20, a[1], 11, b[0], 21, b[1], 12, c[0], 22, c[1], 13, c[0], 23, c[1]); }
          else if (p.pts.length === 2) { const [a, b] = p.pts.map(Q); g(0, 'LINE', 8, p.layer, 10, a[0], 20, a[1], 11, b[0], 21, b[1]); }
          else { g(0, 'POLYLINE', 8, p.layer, 66, 1, 70, p.close ? 1 : 0); for (const q of p.pts.map(Q)) g(0, 'VERTEX', 8, p.layer, 10, q[0], 20, q[1]); g(0, 'SEQEND'); }
        }
        low = Math.min(low, Math.min(...ys) - Math.max(...ys) - 6); cx += Math.max(...xs) - Math.min(...xs) + 12;
      }
      if (cx) rowTop += low - 14;
    }
    g(0, 'ENDSEC', 0, 'EOF'); return o.join('\r\n') + '\r\n';
  }

  window.Draw = { Sheet, LW, DASH, pick, scaleName, tw, toSVG, toPDF, toDXF, W, H, FF };
})();
