// Омор: қабул, рафтагон, хатмкунандагон, ҳозира — аз рӯи сол.
/* ---------- Омор ---------- */
const pc = (n, t) => t ? (n / t * 100).toFixed(1).replace('.0', '') + '%' : '0%';
let statY = null, statQ = '';
// Диаграммаи доиравӣ (SVG, бе китобхона): segs = [[номи қисм, шумора, ранг], ...]
function pieChart(segs, center, sub) {
  const tot = segs.reduce((a, s) => a + s[1], 0); if (!tot) return '';
  let off = 0;
  const arcs = segs.map(([, n, col]) => { const q = n / tot * 100, o = off; off += q; return q ? `<circle r="15.9155" cx="21" cy="21" fill="none" stroke="${col}" stroke-width="5.5" pathLength="100" stroke-dasharray="${q} ${100 - q}" stroke-dashoffset="${-o}" transform="rotate(-90 21 21)"/>` : ''; }).join('');
  return `<div class="donutwrap"><svg viewBox="0 0 42 42" class="donut"><circle r="15.9155" cx="21" cy="21" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="5.5"/>${arcs}<text x="21" y="21.5" text-anchor="middle" class="dn">${center ?? tot}</text><text x="21" y="26" text-anchor="middle" class="dl">${sub}</text></svg>
    <div class="dleg">${segs.map(([l, n, col]) => `<div class="dli"><i style="background:${col}"></i>${l}<small>${pc(n, tot)}</small><b>${n}</b></div>`).join('')}</div></div>`;
}
// Хонандагони ҳозира аз рӯи зинаҳои таҳсил: ибтидоӣ (1–4), асосӣ (5–9), миёна (10–11)
function stagePanel(now) {
  const c = Array(12).fill(0); now.forEach(x => { if (x.c >= 1 && x.c <= 11) c[x.c] = x.n; });
  const s = (a, b) => c.slice(a, b + 1).reduce((x, y) => x + y, 0);
  const pie = pieChart([['Ибтидоӣ (1–4)', s(1, 4), '#6aa1ea'], ['Асосӣ (5–9)', s(5, 9), '#c8a14a'], ['Миёна (10–11)', s(10, 11), '#5fcf9a']], undefined, 'хонанда');
  return pie ? `<div class="panel"><h3>Зинаҳои таҳсил</h3><p class="cnt" style="margin-top:-6px">Хонандагони ҳозира: ибтидоӣ, асосӣ ва миёна.</p>${pie}</div>` : '';
}
async function viewStats() {
  const [d, grads] = await Promise.all([api('/api/stats'), api('/api/students?status=graduated')]);
  const Y0 = d.year, lab = y => `${y}–${y + 1}`, by = {};
  const R = y => by[y] ??= { adm: 0, first: 0, other: 0, out: 0, college: 0, university: 0, other_d: 0, unrec: 0, g9: 0, g9c: 0, g9o: 0, cls: Array(12).fill(0) };
  d.adm.forEach(r => Object.assign(R(r.y), { adm: r.total, first: r.first_grade, other: r.from_other }));
  d.admc.forEach(r => R(r.y).cls[r.c] += r.n);
  d.out.forEach(r => R(r.y).out = r.n);
  d.gr.forEach(r => { const x = R(r.y); if (r.c === 9) { x.g9 += r.n; x[r.t === 'college' ? 'g9c' : 'g9o'] += r.n; } else x[r.t === 'other' ? 'other_d' : r.t] += r.n; });
  d.unrec.forEach(r => R(r.y).unrec = r.n);
  R(Y0);
  const years = Object.keys(by).map(Number).filter(y => y <= Y0), minY = Math.min(...years), all = [];
  for (let y = Y0; y >= minY; y--) all.push(y);
  if (statY === null || !all.includes(statY)) statY = Y0;
  const gT = r => r.college + r.university + r.other_d, gAll = r => gT(r) + r.unrec;
  const delta = (a, b) => { if (!b) return a ? { t: 'нав', c: '' } : { t: '—', c: '' }; const p = Math.round((a - b) / b * 100); return { t: (p > 0 ? '▲ +' : p < 0 ? '▼ ' : '') + p + '%', c: p > 0 ? 'up' : p < 0 ? 'down' : '' }; };

  $('#main').innerHTML = `${banner('Омор', 'Солро интихоб кунед ё ҷустуҷӯ кунед — ҳама рақамҳо барои ҳамон соли таҳсил нишон дода мешаванд')}
  <div class="panel yfind"><div class="yrow"><button class="ynav" id="yPrev" aria-label="Соли пеш">‹</button>
    <div class="ysearch"><input id="yq" inputmode="numeric" placeholder="🔍 Солро нависед, масалан 2023" value="${esc(statQ)}" autocomplete="off"></div>
    <button class="ynav" id="yNext" aria-label="Соли баъд">›</button></div>
   <div class="ychips" id="ychips"></div></div>
  <div id="ybody"></div>
  <div class="panel"><h3>Муқоисаи солҳо</h3><p class="cnt" style="margin-top:-6px">Ба сутун ё сатр зер кунед — омори ҳамон сол кушода мешавад.</p>
   <div class="legend"><span><i style="background:linear-gradient(180deg,#6aa1ea,#3a6bb8)"></i>Қабул шуд</span><span><i class="c-college"></i>Хатм кард</span><span><i style="background:var(--rose)"></i>Ба мактаби дигар рафт</span></div>
   <div class="ychart" id="ychart"></div>
   <div class="tscroll"><table class="st" id="ytable"></table></div></div>`;

  const chips = () => {
    const q = statQ.replace(/\D/g, ''), v = all.filter(y => !q || lab(y).replace('–', '').includes(q) || String(y).includes(q) || String(y + 1).includes(q));
    $('#ychips').innerHTML = v.length ? v.map(y => `<button class="ychip ${y === statY ? 'on' : ''}" data-y="${y}">${lab(y)}${y === Y0 ? ' <small>ҷорӣ</small>' : ''}</button>`).join('') : '<span class="cnt">Барои ин сол маълумот нест</span>';
    return v;
  };
  const body = () => {
    const r = by[statY] || R(statY), p = by[statY - 1], dA = delta(r.adm, p?.adm || 0), g = gT(r), ga = gAll(r);
    const yearGrads = grads.filter(x => finY(x) === statY + 1).sort((a, b) => gcOf(b.status === 'graduated' ? b : {}) - gcOf(a.status === 'graduated' ? a : {}));
    const pa = p?.adm || 0;
    const first = !r.adm ? `Дар соли таҳсили <b>${lab(statY)}</b> ба мактаб хонанда қабул нашудааст.`
      : `Дар соли таҳсили <b>${lab(statY)}</b> ба мактаб <b>${r.adm} хонанда</b> қабул шуд` + (!pa ? ' (дар соли пеш қабул набуд).' : r.adm === pa ? ' — ба андозаи соли пеш.' : ` — ${Math.abs(r.adm - pa)} нафар ${r.adm > pa ? 'зиёдтар' : 'камтар'} аз соли ${lab(statY - 1)}.`);
    const sentence = [first,
      r.out ? `<b>${r.out}</b> нафар ба мактабҳои дигар рафт.` : '',
      r.g9 ? `<b>${r.g9}</b> нафар баъд аз синфи 9 рафт${r.g9c ? `: ${r.g9c} ба коллеҷ ё литсейи касбӣ` : ''}${r.g9o ? `${r.g9c ? ',' : ':'} ${r.g9o} ба ҷойи дигар` : ''}.` : '',
      ga ? `<b>${ga}</b> нафар мактабро хатм ${statY === Y0 ? 'мекунад' : 'кард'}${g ? `: ${[r.college && `${r.college} ба коллеҷ`, r.university && `${r.university} ба донишгоҳ`, r.other_d && `${r.other_d} ба ҷойи дигар`].filter(Boolean).join(', ')}` : ''}${r.unrec ? ` (барои ${r.unrec} нафар ҷойи дохилшавӣ ҳоло ворид нашудааст)` : ''}.` : ''].filter(Boolean).join(' ');
    const mx = Math.max(1, ...r.cls);
    const seg = [['college', 'Коллеҷ', r.college], ['university', 'Донишгоҳ', r.university], ['other', 'Ҷойи дигар', r.other_d]]; let off = 0;
    const donut = g ? `<div class="donutwrap"><svg viewBox="0 0 42 42" class="donut"><circle r="15.9155" cx="21" cy="21" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="5.5"/>${seg.map(([k, , n]) => { const q = n / g * 100, o = off; off += q; return q ? `<circle class="dseg c-${k}s" r="15.9155" cx="21" cy="21" fill="none" stroke-width="5.5" pathLength="100" stroke-dasharray="${q} ${100 - q}" stroke-dashoffset="${-o}" transform="rotate(-90 21 21)"/>` : ''; }).join('')}<text x="21" y="21.5" text-anchor="middle" class="dn">${g}</text><text x="21" y="26" text-anchor="middle" class="dl">дохил шуд</text></svg>
      <div class="dleg">${seg.map(([k, l, n]) => `<div class="dli"><i class="c-${k}"></i>${l}<small>${pc(n, g)}</small><b>${n}</b></div>`).join('')}</div></div>` : '';
    const nowCls = statY === Y0 && d.now.length ? (() => { const c = Array(12).fill(0); d.now.forEach(x => c[x.c] = x.n); const m = Math.max(1, ...c); const tot = c.reduce((a, b) => a + b, 0);
      return `<div class="panel"><h3>Ҳозир дар мактаб: ${tot} хонанда</h3><p class="cnt" style="margin-top:-6px">Хонандагони ҳозира аз рӯи синф (соли ҷорӣ).</p><div class="cbars">${c.slice(1).map((n, i) => `<div class="cbar"><b>${n || ''}</b><span style="height:${n / m * 100}%"></span><small>${i + 1}</small></div>`).join('')}</div></div>`; })() : '';
    $('#ybody').innerHTML = `<div class="yhead"><div><span class="ylab">Соли таҳсил</span><h2 class="t">${lab(statY)}</h2></div>${statY === Y0 ? '<span class="b b-in">ҷорӣ</span>' : ''}</div>
     <div class="panel ysum"><p>${sentence}</p></div>
     <div class="kpis">
      <div class="kpi main"><b data-count="${r.adm}">${r.adm}</b><span>қабул шуд <em class="${dA.c}">${dA.t}</em><br><small>нисбат ба ${lab(statY - 1)}: ${p?.adm || 0}</small></span></div>
      <div class="kpi"><b data-count="${r.first}">${r.first}</b><span>ба синфи 1</span></div>
      <div class="kpi"><b data-count="${r.other}">${r.other}</b><span>аз мактабҳои дигар омад</span></div>
      <div class="kpi" style="border-top-color:var(--rose)"><b data-count="${r.out}">${r.out}</b><span>ба мактаби дигар рафт</span></div>
      <div class="kpi" style="border-top-color:var(--green)"><b data-count="${ga}">${ga}</b><span>синфи 11-ро хатм ${statY === Y0 ? 'мекунад' : 'кард'} (июни ${statY + 1})</span></div>
      ${r.g9 ? `<div class="kpi" style="border-top-color:var(--gold)"><b data-count="${r.g9}">${r.g9}</b><span>баъд аз синфи 9 рафт · коллеҷ ${pc(r.g9c, r.g9)}</span></div>` : ''}</div>
     ${nowCls}${statY === Y0 ? stagePanel(d.now) : ''}
     ${r.adm ? `<div class="panel"><h3>Қабул аз рӯи синфҳо</h3><div class="cbars">${r.cls.slice(1).map((n, i) => `<div class="cbar"><b>${n || ''}</b><span style="height:${n / mx * 100}%"></span><small>${i + 1}</small></div>`).join('')}</div></div>` : ''}
     <div class="panel"><h3>Хатмкунандагони ${statY + 1}</h3>
      ${ga || r.g9 ? `${donut}${r.g9 ? `<div class="g9box"><b>📗 Баъд аз синфи 9: ${r.g9} нафар</b><span>Коллеҷ / литсейи касбӣ: <b>${r.g9c}</b> (${pc(r.g9c, r.g9)})</span><span>Ҷойи дигар: <b>${r.g9o}</b> (${pc(r.g9o, r.g9)})</span></div>` : ''}${r.unrec ? `<div class="ribbon in" style="margin-bottom:14px"><big>⚠</big><div>Барои ${r.unrec} хатмкунанда ҷойи дохилшавӣ ворид нашудааст.<small><a href="#" id="toGr">Ба бахши «Хатмкунандагон» гузаред</a> ва «+ Ворид кардани ҷой»-ро зер кунед.</small></div></div>` : ''}
       <input id="gq2" placeholder="🔍 Ҷустуҷӯи хатмкунанда: ном, фамилия ё донишгоҳ…" style="margin-bottom:10px"><div class="glist" id="glist"></div>`
      : '<p class="empty">Дар ин сол хатмкунанда нест.</p>'}</div>`;
    const gl = () => { const q = ($('#gq2')?.value || '').toLowerCase(); if (!$('#glist')) return;
      const v = yearGrads.filter(x => `${x.familiya} ${x.name} ${x.otch || ''} ${x.dest_name || ''}`.toLowerCase().includes(q)).sort((a, b) => a.familiya.localeCompare(b.familiya));
      $('#glist').innerHTML = v.length ? v.map(x => `<div class="grow" data-id="${x.id}"><b>${esc(x.familiya)} ${esc(x.name)}</b><span>${x.status === 'graduated' && gcOf(x) === 9 ? '<span class="b">синфи 9</span> ' : ''}${x.status === 'graduated' ? `<span class="b ${x.dest_type === 'college' ? 'b-in' : ''}">${DEST[x.dest_type]}</span> ${esc(x.dest_name)}` : '<span class="b b-wait">ворид нашудааст</span>'}</span></div>`).join('') : '<p class="cnt">Ёфт нашуд.</p>'; };
    gl(); if ($('#gq2')) $('#gq2').oninput = gl;
    if ($('#glist')) $('#glist').onclick = e => { const x = e.target.closest('.grow'); if (x) detail(x.dataset.id); };
    if ($('#toGr')) $('#toGr').onclick = e => { e.preventDefault(); gf.year = String(statY + 1); gf.type = 'none'; go('grads'); };
    document.querySelectorAll('.ybar').forEach(b => b.classList.toggle('on', +b.dataset.y === statY));
    document.querySelectorAll('#ytable tr[data-y]').forEach(b => b.classList.toggle('on', +b.dataset.y === statY));
  };
  const pick = y => { statY = y; chips(); body(); };
  // диаграмма ва ҷадвал барои ҳамаи солҳо
  const asc = all.slice().reverse(), cm = Math.max(1, ...asc.map(y => Math.max(by[y]?.adm || 0, gAll(by[y] || R(y)), by[y]?.out || 0)));
  $('#ychart').innerHTML = asc.map(y => { const r = by[y]; return `<button class="ybar" data-y="${y}" title="${lab(y)}"><span class="bars"><i class="ba" style="height:${(r.adm / cm) * 100}%"></i><i class="bg" style="height:${(gAll(r) / cm) * 100}%"></i><i class="bo" style="height:${(r.out / cm) * 100}%"></i></span><small>${String(y).slice(2)}–${String(y + 1).slice(2)}</small></button>`; }).join('');
  $('#ytable').innerHTML = `<tr><th>Соли таҳсил</th><th>Қабул</th><th>Тағйир</th><th>Рафт</th><th>Хатми 11</th><th>Коллеҷ</th><th>Донишгоҳ</th><th>Пас аз 9</th></tr>` +
    all.map(y => { const r = by[y], dl = delta(r.adm, by[y - 1]?.adm || 0), g = gT(r); return `<tr data-y="${y}"><td>${lab(y)}</td><td>${r.adm}</td><td class="${dl.c}">${dl.t}</td><td>${r.out}</td><td>${gAll(r)}</td><td>${r.college}${g ? ` <small>(${pc(r.college, g)})</small>` : ''}</td><td>${r.university}${g ? ` <small>(${pc(r.university, g)})</small>` : ''}</td><td>${r.g9}</td></tr>`; }).join('');
  $('#ychart').onclick = e => { const b = e.target.closest('.ybar'); if (b) { pick(+b.dataset.y); $('#ybody').scrollIntoView({ behavior: 'smooth', block: 'start' }); } };
  $('#ytable').onclick = e => { const b = e.target.closest('tr[data-y]'); if (b) { pick(+b.dataset.y); $('#ybody').scrollIntoView({ behavior: 'smooth', block: 'start' }); } };
  $('#ychips').onclick = e => { const b = e.target.closest('.ychip'); if (b) pick(+b.dataset.y); };
  $('#yq').oninput = e => {
    statQ = e.target.value; const v = chips(), q = statQ.replace(/\D/g, '');
    if (!v.length) return;
    if (q.length >= 4) { const exact = v.find(y => String(y) === q.slice(0, 4)) ?? v.find(y => String(y + 1) === q.slice(0, 4)); pick(exact ?? v[0]); }
    else if (v.length === 1) pick(v[0]);
  };
  $('#yq').onkeydown = e => { if (e.key === 'Enter') { const v = chips(); if (v.length) pick(v[0]); } };
  $('#yPrev').onclick = () => { if (statY > minY) pick(statY - 1); };
  $('#yNext').onclick = () => { if (statY < Y0) pick(statY + 1); };
  chips(); body();
  const yc = $('#ychart'); yc.scrollLeft = yc.scrollWidth;
}
