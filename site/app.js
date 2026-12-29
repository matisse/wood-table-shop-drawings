(function () {
  const { DEFAULTS, SPECIES, JOINER, fmt, parseInches, build, cutList } = Model, $ = id => document.getElementById(id);
  const today = new Date(), iso = `${today.getMonth() + 1}/${today.getDate()}/${today.getFullYear()}`;
  // [key, label, type]; type: in (inches), auto (inches, blank = automatic), pct, text, or a SELECTS key
  const SELECTS = {
    species: Object.keys(SPECIES).map(s => [s, Model.fullName(s)]),
    ends: [['none', 'Plain ends'], ['breadboard', 'Breadboard ends']],
    bit: Object.entries(JOINER.bits).map(([d, n]) => [d, `${d} mm, ${n.endsWith('supplied') ? 'supplied bits' : n.split(',')[0] + ' bits'}`]),
  };
  const GROUPS = [
    ['Table top', [['topW', 'Width'], ['topL', 'Length'], ['topT', 'Thickness'], ['maxBoard', 'Widest board allowed'], ['ends', 'End style', 'ends'], ['bbW', 'Breadboard width']]],
    ['Legs and height', [['height', 'Overall height'], ['leg', 'Leg size (square)'], ['legStock', 'Leg stock thickness']]],
    ['Aprons', [['apronW', 'Width'], ['apronT', 'Thickness'], ['setback', 'Setback from leg face']]],
    ['Overhang and chamfer', [['ovEnd', 'Top overhang, ends'], ['ovSide', 'Top overhang, sides'], ['chamfer', 'Chamfer']]],
    ['Joinery', [['tenT', 'Apron tenon thickness', 'auto'], ['tenL', 'Apron tenon length', 'auto'], ['shTop', 'Top shoulder', 'auto'], ['shBot', 'Bottom shoulder', 'auto']], 'Leave a field blank to size it from the parts around it.'],
    ['Top dowels', [['bit', 'Dowel and bit size', 'bit'], ['dowL', 'Dowel length', 'auto'], ['dowPitch', 'Pair spacing']], `Sized for the ${JOINER.name} doweling joiner, which drills two holes ${fmt(JOINER.pair)} center to center. Spacing is measured between pair centers.`],
    ['Material and title block', [['species', 'Species', 'species'], ['mcSwing', 'Moisture swing, %', 'pct'], ['waste', 'Lumber waste, %', 'pct'], ['project', 'Project', 'text'], ['drawnBy', 'Drawn by', 'text'], ['date', 'Date', 'text'], ['rev', 'Revision', 'text']]],
  ];
  const types = {}; GROUPS.forEach(g => g[1].forEach(([k, , t]) => types[k] = t || 'in'));
  const base = { ...DEFAULTS, date: iso };
  let raw, model = null, sheets = [], cur = 0, zoom = 1;
  const show = (k, v) => v === null ? '' : types[k] === 'in' || types[k] === 'auto' ? (Math.abs(v * 32 - Math.round(v * 32)) < 1e-6 ? Model.frac(v) : String(v)) : String(v);
  const fresh = src => Object.fromEntries(Object.keys(types).map(k => [k, show(k, k in src ? src[k] : base[k])]));

  function form() {
    $('form').innerHTML = GROUPS.map(([name, fs, hint]) => {
      const body = `${hint ? `<p class="hint">${hint}</p>` : ''}` + fs.map(([k, label, t]) => {
        const c = SELECTS[t] ? `<select id="f-${k}" name="${k}" aria-describedby="m-${k}">${SELECTS[t].map(([v, s]) => `<option value="${v}">${s}</option>`).join('')}</select>`
          : `<input id="f-${k}" name="${k}" autocomplete="off" ${t === 'text' ? 'maxlength="60"' : 'inputmode="text"'} aria-describedby="m-${k}">`;
        return `<div class="row${t === 'text' || SELECTS[t] ? ' wide' : ''}"><label for="f-${k}">${label}</label>${c}<span class="msg" id="m-${k}"></span></div>`;
      }).join('');
      return hint ? `<details><summary>${name}</summary><fieldset aria-label="${name}">${body}</fieldset></details>` : `<fieldset><legend>${name}</legend>${name === 'Table top' ? '<p class="hint">Inches. Decimals and fractions both work: 1.25 or 1-1/4.</p>' : ''}${body}</fieldset>`;
    }).join('') + '<button type="button" id="reset">Reset to starting sizes</button>';
    $('reset').onclick = () => { raw = fresh({}); fill(); update(); };
    $('form').oninput = e => { raw[e.target.name] = e.target.value; update(); };
    $('form').onsubmit = e => e.preventDefault();
    // Arrow keys nudge by 1/8 in
    $('form').onkeydown = e => {
      const k = e.target.name, d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (!d || !['in', 'auto', 'pct'].includes(types[k])) return;
      const v = types[k] === 'pct' ? parseFloat(e.target.value) : parseInches(e.target.value || (e.target.placeholder.match(/[\d/-]+/) || [''])[0]); if (!Number.isFinite(v)) return;
      e.preventDefault(); e.target.value = raw[k] = show(k, Math.max(0, v + d * (types[k] === 'pct' ? 1 : .125))); update();
    };
  }
  const fill = () => { for (const k in raw) $('f-' + k).value = raw[k]; };

  function read() {
    const p = {}; $('f-bbW').closest('.row').hidden = raw.ends !== 'breadboard';
    for (const k in types) { const v = raw[k], t = types[k]; p[k] = t === 'bit' ? +v : t === 'text' || SELECTS[t] ? v.trim() : t === 'pct' ? (/^\s*\d*\.?\d+\s*%?\s*$/.test(v) ? parseFloat(v) : NaN) : t === 'auto' && !v.trim() ? null : parseInches(v); }
    return p;
  }
  function update() {
    const r = build(read()); let errs = r.issues.filter(i => i.lvl === 'error');
    for (const k in types) { const e = errs.find(i => i.f === k); $('m-' + k).textContent = e ? e.msg : ''; $('f-' + k).setAttribute('aria-invalid', !!e); if (types[k] === 'auto') $('f-' + k).placeholder = r.auto[k] ? 'Auto ' + fmt(r.auto[k]) : 'Auto'; }
    errs.forEach(e => { const d = e.f && $('f-' + e.f).closest('details'); if (d) d.open = true; });
    model = r.m;
    if (model) { sheets = Sheets.all(model); tabs(); }
    ['pdf', 'dxf', 'csv'].forEach(b => $(b).disabled = !model);
    const list = errs.length ? ['The drawings below show the last valid sizes. Fix these to continue:', ...new Set(errs.map(e => e.msg))] : r.issues.map(i => i.msg);
    $('status').className = errs.length ? 'bad' : ''; $('status').innerHTML = list.length ? '<ul>' + list.map(t => `<li>${t}</li>`).join('') + '</ul>' : '';
    draw();
  }
  // Sheet 8 only exists with breadboard ends
  function tabs() {
    const T = Sheets.titles(model); if ($('tabs').children.length === T.length) return;
    $('tabs').innerHTML = T.map((t, i) => `<button type="button">${i + 1}. ${t}</button>`).join('');
    [...$('tabs').children].forEach((b, i) => b.onclick = () => { cur = i; draw(); }); cur = Math.min(cur, T.length - 1);
  }
  function draw() {
    if (sheets[cur]) $('paper').innerHTML = Draw.toSVG(sheets[cur], `Sheet ${cur + 1}: ${sheets[cur].title}`);
    $('paper').classList.toggle('stale', !model); $('paper').style.width = zoom * 100 + '%';
    $('zfit').textContent = zoom === 1 ? 'Fit' : Math.round(zoom * 100) + '%'; $('zout').disabled = zoom <= 1; $('zin').disabled = zoom >= 4;
    [...$('tabs').children].forEach((b, i) => b.setAttribute('aria-current', i === cur));
  }
  function setZoom(z) { const s = $('stage'), f = z / zoom, cx = (s.scrollLeft + s.clientWidth / 2) * f, cy = (s.scrollTop + s.clientHeight / 2) * f; zoom = z; draw(); s.scrollLeft = cx - s.clientWidth / 2; s.scrollTop = cy - s.clientHeight / 2; }

  const slug = () => (model?.project || 'table').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'table';
  function save(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  function csv() {
    const c = cutList(model), q = v => `"${String(v ?? '').replace(/^([=+@])/, "'$1").replace(/"/g, '""')}"`, d = v => v == null ? '' : +v.toFixed(4);
    const rows = [['Mark', 'Part', 'Qty', 'Finished T (in)', 'Finished W (in)', 'Finished L (in)', 'Rough W (in)', 'Rough L (in)', 'Stock', 'Board feet', 'Notes'], ...c.rows.map(r => [r.mark, r.part, r.qty, r.dia ? 'Dia ' + r.dia : d(r.t), d(r.w), d(r.l), d(r.rw), d(r.rl), r.quarter || 'Offcuts', r.bf ? r.bf.toFixed(1) : '', r.note]), [], ['Lumber to buy', `Includes ${model.waste}% waste`], ...c.lumber.map(l => [model.species + ' ' + l.q, l.buy + ' bd ft'])];
    return '\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n');
  }

  async function init() {
    const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    for (const [d, weight] of [[FONT_DATA.regular, '400'], [FONT_DATA.bold, '600']]) document.fonts.add(await new FontFace('ShopSansC', bytes(d), { weight }).load());
    form(); raw = fresh({}); fill(); update();
    $('zin').onclick = () => setZoom(Math.min(4, zoom + .5)); $('zout').onclick = () => setZoom(Math.max(1, zoom - .5)); $('zfit').onclick = () => setZoom(1);
    $('pdf').onclick = () => save(Draw.toPDF(sheets, { title: model.project || 'Table shop drawings', author: model.drawnBy }), slug() + '-shop-drawings.pdf');
    $('dxf').onclick = () => save(new Blob([Draw.toDXF(sheets)], { type: 'application/dxf' }), slug() + '-full-size.dxf');
    $('csv').onclick = () => save(new Blob([csv()], { type: 'text/csv' }), slug() + '-cut-list.csv');
    $('saveSetup').onclick = () => save(new Blob([JSON.stringify({ app: 'table-shop-drawings', version: 1, inputs: raw }, null, 2)], { type: 'application/json' }), slug() + '-setup.json');
    $('openSetup').onclick = () => $('setupFile').click();
    $('setupFile').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try { const j = JSON.parse(await f.text()); if (j.app !== 'table-shop-drawings' || !j.inputs) throw 0; const n = fresh({}); for (const k in n) if (typeof j.inputs[k] === 'string') n[k] = j.inputs[k]; for (const k in n) if (SELECTS[types[k]] && !SELECTS[types[k]].some(o => o[0] === n[k])) n[k] = String(base[k]);
        const old = parseInches(j.inputs.dowD || ''); // setups saved before the joiner stored the diameter in inches
        if (!j.inputs.bit && old) n.bit = Object.keys(JOINER.bits).reduce((a, b) => Math.abs(b / 25.4 - old) < Math.abs(a / 25.4 - old) ? b : a);
        if (!j.inputs.ends) n.ends = 'none'; // setups saved before breadboards were an option had plain ends
        raw = n; fill(); update(); }
      catch { $('status').className = 'bad'; $('status').innerHTML = '<ul><li>That file is not a saved table setup. Choose a file made with Save setup.</li></ul>'; }
      e.target.value = '';
    };
  }
  window.__app = { get sheets() { return sheets; }, get model() { return model; } };
  init();
})();
