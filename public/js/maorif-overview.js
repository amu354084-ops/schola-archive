// Панели маориф — 1. Шарҳи умумӣ: ҷумҳурӣ → вилоят → ноҳия → мактаб.
(() => {
  'use strict';
  const { $, $$, esc, LEVEL, DEST, regionName, lab, pc, qs, S, cache, api, banner, go, areaSelects, bindArea } = MAORIF._;
  const X = MAORIF._;   // бахшҳои дигар (масалан X.schoolPage) — ҳангоми зеркунӣ

  /* ---------- 1. Шарҳи умумӣ ---------- */
  async function vOverview() {
    const d = await api('/api/m/overview?' + qs({ year: S.F.year ?? '', region: S.F.region, district: S.F.district, school: S.F.school }));
    const Y = d.Y, Y0 = d.year;
    const sum = (rows, k = 'n') => rows.reduce((a, r) => a + r[k], 0);
    const st = { pending: 0, approved: 0, blocked: 0 }; d.schools.forEach(r => st[r.st] += r.n);
    const by = {}; const R = y => by[y] ??= { adm: 0, first: 0, other: 0, out: 0, college: 0, university: 0, other_d: 0, unrec: 0, g9: 0, g9c: 0, g9o: 0 };
    d.admS.forEach(r => Object.assign(R(r.y), { adm: r.n, first: r.first, other: r.other }));
    d.grS.forEach(r => { const x = R(r.y); if (r.c === 9) { x.g9 += r.n; x[r.t === 'college' ? 'g9c' : 'g9o'] += r.n; } else x[r.t === 'other' ? 'other_d' : r.t] += r.n; });
    d.unS.forEach(r => R(r.y).unrec += r.n);
    d.outS.forEach(r => R(r.y).out = r.n);
    R(Y0); R(Y);
    const known = Object.keys(by).map(Number).filter(y => y <= Y0), minY = Math.max(Math.min(...known), Y0 - 15);
    for (let y = minY; y <= Y0; y++) R(y);
    const years = Object.keys(by).map(Number).filter(y => y <= Y0 && y >= minY).sort((a, b) => b - a);
    const r = by[Y], p = by[Y - 1] || R(Y - 1), g = r.college + r.university + r.other_d, ga = g + r.unrec;
    const nowTotal = sum(d.now);
    const dA = !p.adm ? null : Math.round((r.adm - p.adm) / p.adm * 100);
    const area = S.F.school ? (d.labels[S.F.school]?.name || 'Мактаб') : S.F.district || (S.F.region ? regionName(S.F.region) : S.me.scope_label);

    // нонреза (breadcrumbs)
    const crumbs = [];
    if (S.me.level === 'ministry') crumbs.push(['Ҷумҳурӣ', { region: '', district: '', school: '' }]);
    if (S.me.level !== 'district' && (S.F.region || S.me.level === 'region')) { const rg = S.F.region || S.me.region; crumbs.push([regionName(rg), { region: S.me.level === 'ministry' ? rg : '', district: '', school: '' }]); }
    if (S.F.district || S.me.level === 'district') crumbs.push([S.F.district || S.me.district, { region: S.F.region, district: S.me.level === 'district' ? '' : S.F.district, school: '' }]);
    if (S.F.school) crumbs.push([d.labels[S.F.school]?.name || 'Мактаб', { ...S.F }]);

    // ҷадвали тақсимот
    const units = {};
    const U = u => units[u] ??= { u, sch: 0, pend: 0, now: 0, adm: 0, college: 0, university: 0, other: 0, unrec: 0, out: 0, g9: 0 };
    d.schools.forEach(x => { if (x.st !== 'blocked') U(x.u).sch += x.st === 'approved' ? x.n : 0; if (x.st === 'pending') U(x.u).pend += x.n; });
    d.now.forEach(x => U(x.u).now += x.n); d.admU.forEach(x => U(x.u).adm += x.n);
    d.grU.forEach(x => { if (x.c === 9) U(x.u).g9 += x.n; else U(x.u)[x.t] += x.n; }); d.unU.forEach(x => U(x.u).unrec += x.n); d.outU.forEach(x => U(x.u).out += x.n);
    const uname = u => d.unit === 'region' ? (regionName(u) || 'Бе вилоят') : d.unit === 'school' ? (d.labels[u]?.name || '—') : (u || 'Бе ноҳия');
    const rows = Object.values(units).filter(x => d.unit !== 'school' || d.labels[x.u]);
    const mxNow = Math.max(1, ...rows.map(x => x.now));
    const unitTitle = { region: 'Аз рӯи вилоятҳо', district: 'Аз рӯи шаҳру ноҳияҳо', school: 'Аз рӯи мактабҳо' }[d.unit];

    // донат: синфи 11 ё синфи 9
    const GC = cache.gcl || 11;
    const seg = GC === 9 ? [['college', 'Коллеҷ / литсейи касбӣ', r.g9c], ['other', 'Ҷойи дигар', r.g9o]] : [['college', 'Коллеҷ', r.college], ['university', 'Донишгоҳ', r.university], ['other', 'Ҷойи дигар', r.other_d]]; let off = 0;
    const gD = GC === 9 ? r.g9 : g;
    const donut = GC === 9 ? (gD ? `<div class="donutwrap"><svg viewBox="0 0 42 42" class="donut"><circle r="15.9155" cx="21" cy="21" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="5.5"/>${seg.map(([k, , n]) => { const q = n / gD * 100, o = off; off += q; return q ? `<circle class="dseg c-${k}s" r="15.9155" cx="21" cy="21" fill="none" stroke-width="5.5" pathLength="100" stroke-dasharray="${q} ${100 - q}" stroke-dashoffset="${-o}" transform="rotate(-90 21 21)"/>` : ''; }).join('')}<text x="21" y="21.5" text-anchor="middle" class="dn">${gD}</text><text x="21" y="26" text-anchor="middle" class="dl">пас аз синфи 9</text></svg>
      <div class="dleg">${seg.map(([k, l, n]) => `<div class="dli"><i class="c-${k}"></i>${l}<small>${pc(n, gD)}</small><b>${n}</b></div>`).join('')}</div></div>` : Y === Y0 ? `<div class="m-wait"><p>Баъд аз синфи 9 рафтагони имсола моҳи июни ${Y + 1} маълум мешаванд. Ҳоло дар синфи 9: <b>${d.c9}</b> нафар.</p></div>` : '<p class="empty">Барои ин сол касе баъд аз синфи 9 сабт нашудааст.</p>')
      : !g && Y === Y0 ? `<div class="m-wait"><p>Хатмкунандагони имсола моҳи июни ${Y + 1} маълум мешаванд. Ҳоло дар синфи 11: <b>${d.c11}</b> нафар.</p>${by[Y - 1] ? `<button class="btn ghost sm" id="oPrevG">Хатмкунандагони июни ${Y} →</button>` : ''}</div>` : g ? `<div class="donutwrap"><svg viewBox="0 0 42 42" class="donut"><circle r="15.9155" cx="21" cy="21" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="5.5"/>${seg.map(([k, , n]) => { const q = n / g * 100, o = off; off += q; return q ? `<circle class="dseg c-${k}s" r="15.9155" cx="21" cy="21" fill="none" stroke-width="5.5" pathLength="100" stroke-dasharray="${q} ${100 - q}" stroke-dashoffset="${-o}" transform="rotate(-90 21 21)"/>` : ''; }).join('')}<text x="21" y="21.5" text-anchor="middle" class="dn">${g}</text><text x="21" y="26" text-anchor="middle" class="dl">дохил шуд</text></svg>
      <div class="dleg">${seg.map(([k, l, n]) => `<div class="dli"><i class="c-${k}"></i>${l}<small>${pc(n, g)}</small><b>${n}</b></div>`).join('')}</div></div>` : '<p class="empty">Барои ин сол маълумоти дохилшавӣ нест.</p>';
    const top = d.top.filter(t => (t.c || 11) === GC).slice(0, 12), topMax = Math.max(1, ...top.map(t => t.n));

    const sentence = [
      `Дар <b>${esc(area)}</b> дар соли таҳсили <b>${lab(Y)}</b> ${r.adm ? `<b>${r.adm}</b> хонанда қабул шуд${dA === null ? '' : ` — ${dA === 0 ? 'ба андозаи соли пеш' : `${Math.abs(dA)}% ${dA > 0 ? 'зиёдтар' : 'камтар'} аз соли ${lab(Y - 1)}`}`}.` : 'хонанда қабул нашудааст.'}`,
      Y === Y0 && !ga ? (d.c11 ? `Дар июни ${Y + 1} <b>${d.c11}</b> хонандаи синфи 11 мактабро хатм мекунад.` : '') : ga ? `<b>${ga}</b> нафар мактабро хатм ${Y === Y0 ? 'мекунад' : 'кард'}${g ? `: <b>${r.university}</b> ба донишгоҳ (${pc(r.university, g)}), <b>${r.college}</b> ба коллеҷ (${pc(r.college, g)})${r.other_d ? `, ${r.other_d} ба ҷойи дигар` : ''}` : ''}${r.unrec ? `; барои ${r.unrec} нафар ҷойи дохилшавӣ ҳанӯз ворид нашудааст` : ''}.` : '',
      r.g9 ? `<b>${r.g9}</b> нафар баъд аз синфи 9 рафт (${r.g9c} ба коллеҷ ё литсейи касбӣ${r.g9o ? `, ${r.g9o} ба ҷойи дигар` : ''}).` : '',
      r.out ? `<b>${r.out}</b> хонанда ба мактаби дигар гузашт.` : ''].filter(Boolean).join(' ');

    // Диаграммаҳои муқоиса: хонандагон аз рӯи вилоят/ноҳия/мактаб (10-тои калонтарин) ва ҳолати мактабҳо
    const compareCharts = () => {
      const topU = rows.filter(x => x.now).sort((a, b) => b.now - a.now).slice(0, 10), m = Math.max(1, ...topU.map(x => x.now));
      const bars = topU.length > 1 ? `<div class="panel"><h3>Хонандагон: ${esc((unitTitle || '').toLowerCase())}</h3><p class="cnt" style="margin-top:-6px">${rows.length > 10 ? '10-тои калонтарин · ' : ''}хонандагони ҳозира</p>
        <div class="hbars">${topU.map(x => `<div class="hbar"><span class="hl">${esc(uname(x.u))}</span><span class="ht"><i style="width:${x.now / m * 100}%"></i></span><b>${x.now}</b></div>`).join('')}</div></div>` : '';
      const tot = st.approved + st.pending + st.blocked;
      let off = 0;
      const seg = [['Фаъол', st.approved, '#5fcf9a'], ['Дар интизори тасдиқ', st.pending, '#c8a14a'], ['Баста', st.blocked, '#e0707f']];
      const pie = tot ? `<div class="panel"><h3>Ҳолати мактабҳо</h3><div class="donutwrap"><svg viewBox="0 0 42 42" class="donut"><circle r="15.9155" cx="21" cy="21" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="5.5"/>${seg.map(([, n, col]) => { const q = n / tot * 100, o = off; off += q; return q ? `<circle r="15.9155" cx="21" cy="21" fill="none" stroke="${col}" stroke-width="5.5" pathLength="100" stroke-dasharray="${q} ${100 - q}" stroke-dashoffset="${-o}" transform="rotate(-90 21 21)"/>` : ''; }).join('')}<text x="21" y="21.5" text-anchor="middle" class="dn">${tot}</text><text x="21" y="26" text-anchor="middle" class="dl">мактаб</text></svg>
        <div class="dleg">${seg.map(([l, n, col]) => `<div class="dli"><i style="background:${col}"></i>${l}<small>${pc(n, tot)}</small><b>${n}</b></div>`).join('')}</div></div></div>` : '';
      return bars || pie ? `<div class="row m-two">${bars}${pie}</div>` : '';
    };
    const asc = years.slice().reverse(), cm = Math.max(1, ...asc.map(y => Math.max(by[y].adm, by[y].college + by[y].university + by[y].other_d + by[y].unrec, by[y].out)));
    $('#mMain').innerHTML = `${banner('Шарҳи умумӣ', `${esc(LEVEL[S.me.level])} · ${esc(S.me.scope_label)}`, `<button class="btn ghost sm" id="oRep">⬇ Ҳисобот (Excel)</button>`)}
    <div class="crumbs">${crumbs.map((c, i) => i < crumbs.length - 1 ? `<button data-c="${i}">${esc(c[0])}</button><span>›</span>` : `<b>${esc(c[0])}</b>`).join('')}</div>
    ${!S.F.school && S.me.level !== 'district' ? `<div class="bar m-area">${areaSelects(S.F)}</div>` : ''}
    <div class="panel yfind"><div class="yrow"><button class="ynav" id="yPrev" aria-label="Соли пеш">‹</button>
      <div class="ychips m-ychips" id="ychips">${years.map(y => `<button class="ychip ${y === Y ? 'on' : ''}" data-y="${y}">${lab(y)}${y === Y0 ? ' <small>ҷорӣ</small>' : ''}</button>`).join('')}</div>
      <button class="ynav" id="yNext" aria-label="Соли баъд">›</button></div></div>
    ${st.pending ? `<button class="ribbon in m-pend" id="oPend"><big>⏳</big><div><b>${st.pending}</b> мактаб тасдиқро интизор аст.<small>Барои дидан ва тасдиқ кардан зер кунед.</small></div></button>` : ''}
    <div class="kpis">
      <div class="kpi main"><b data-count="${nowTotal}">${nowTotal}</b><span>хонандагони ҳозира</span></div>
      <div class="kpi"><b data-count="${st.approved}">${st.approved}</b><span>мактаби фаъол${st.pending ? ` · <em class="up">+${st.pending} дар интизор</em>` : ''}</span></div>
      <div class="kpi" style="border-top-color:var(--univ)"><b data-count="${r.adm}">${r.adm}</b><span>қабул дар ${lab(Y)} ${dA === null ? '' : `<em class="${dA > 0 ? 'up' : dA < 0 ? 'down' : ''}">${dA > 0 ? '▲ +' : dA < 0 ? '▼ ' : ''}${dA}%</em>`}</span></div>
      ${Y === Y0 && !ga ? `<div class="kpi" style="border-top-color:var(--green)"><b data-count="${d.c11}">${d.c11}</b><span>хатм мекунанд дар июни ${Y + 1} (ҳоло синфи 11)</span></div>`
        : `<div class="kpi" style="border-top-color:var(--green)"><b data-count="${ga}">${ga}</b><span>хатм (июни ${Y + 1})${g ? ` · донишгоҳ ${pc(r.university, g)}` : ''}</span></div>`}
      <div class="kpi" style="border-top-color:var(--rose)"><b data-count="${r.out}">${r.out}</b><span>интиқол ба мактаби дигар</span></div></div>
    <div class="panel ysum"><p>${sentence}</p></div>
    ${d.unit && rows.length ? `<div class="panel"><h3>${unitTitle} · ${lab(Y)}</h3><p class="cnt" style="margin-top:-6px">${d.unit === 'school' ? 'Ба мактаб зер кунед — саҳифаи он кушода мешавад.' : 'Ба сатр зер кунед — ба дохили он мегузаред.'} Сарлавҳаро зер кунед — тартиб иваз мешавад.</p>
      <div class="tscroll"><table class="st dtab" id="dtab"><thead><tr>
        <th data-k="name">Ном</th><th data-k="sch">Мактаб</th><th data-k="now">Хонандагон</th><th data-k="adm">Қабул</th><th data-k="gr">Хатми 11</th><th data-k="university">Донишгоҳ</th><th data-k="college">Коллеҷ</th><th data-k="g9">Пас аз 9</th><th data-k="out">Интиқол</th></tr></thead><tbody></tbody></table></div></div>` : ''}
    ${compareCharts()}
    <div class="row m-two">
      <div class="panel"><div class="trow"><h3 style="margin:0">Хатмкунандагони ${Y + 1}: ба куҷо</h3><div class="pills gcsw" style="margin:0"><button class="pill ${GC === 11 ? 'on' : ''}" data-gcs="11">Синфи 11</button><button class="pill ${GC === 9 ? 'on' : ''}" data-gcs="9">Синфи 9</button></div></div><div style="margin-top:14px">${donut}</div></div>
      <div class="panel"><h3>Муассисаҳои асосӣ · синфи ${GC}</h3>${!top.length && Y === Y0 ? '<p class="empty">Пас аз хатм (июни ' + (Y + 1) + ') пур мешавад.</p>' : top.length ? `<div class="toplist">${top.map((t, i) => `<div class="topi"><span class="tn">${i + 1}</span><div><b>${esc(t.name)}</b><small>${DEST[t.t]}</small><i style="width:${t.n / topMax * 100}%" class="c-${t.t}"></i></div><em>${t.n}</em></div>`).join('')}</div>` : '<p class="empty">Ҳанӯз маълумот нест.</p>'}</div>
    </div>
    <div class="panel"><h3>Аз рӯи солҳо</h3><p class="cnt" style="margin-top:-6px">Ба сутун зер кунед — ҳамон сол интихоб мешавад.</p>
      <div class="legend"><span><i style="background:linear-gradient(180deg,#6aa1ea,#3a6bb8)"></i>Қабул</span><span><i class="c-college"></i>Хатм</span><span><i style="background:var(--rose)"></i>Интиқол</span></div>
      <div class="ychart" id="ychart">${asc.map(y => { const x = by[y], gg = x.college + x.university + x.other_d + x.unrec; return `<button class="ybar ${y === Y ? 'on' : ''}" data-y="${y}" title="${lab(y)}: қабул ${x.adm}, хатм ${gg}, интиқол ${x.out}"><span class="bars"><i class="ba" style="height:${x.adm / cm * 100}%"></i><i class="bg" style="height:${gg / cm * 100}%"></i><i class="bo" style="height:${x.out / cm * 100}%"></i></span><small>${String(y).slice(2)}–${String(y + 1).slice(2)}</small></button>`; }).join('')}</div></div>`;

    // ҷадвал бо тартибдиҳӣ
    let sk = cache.sk || 'now', sd = cache.sd || -1;
    const drawT = () => {
      const tb = $('#dtab tbody'); if (!tb) return;
      const val = (x, k) => k === 'name' ? uname(x.u) : k === 'gr' ? x.college + x.university + x.other + x.unrec : x[k];
      const list = rows.slice().sort((a, b) => { const A = val(a, sk), B = val(b, sk); return (typeof A === 'string' ? A.localeCompare(B) : A - B) * sd; });
      tb.innerHTML = list.map(x => { const gg = x.college + x.university + x.other; return `<tr data-u="${esc(x.u)}">
        <td><b>${esc(uname(x.u))}</b>${d.unit === 'school' && d.labels[x.u]?.status === 'pending' ? ' <span class="b b-wait">интизор</span>' : ''}${d.unit !== 'school' && x.pend ? ` <span class="b b-wait">+${x.pend}</span>` : ''}</td>
        <td>${d.unit === 'school' ? '' : x.sch}</td>
        <td><div class="cellbar"><span>${x.now}</span><i style="width:${x.now / mxNow * 100}%"></i></div></td>
        <td>${x.adm}</td><td>${gg + x.unrec}</td><td>${x.university}<small>${gg ? ' ' + pc(x.university, gg) : ''}</small></td><td>${x.college}<small>${gg ? ' ' + pc(x.college, gg) : ''}</small></td><td>${x.g9}</td><td>${x.out}</td></tr>`; }).join('');
      $$('#dtab th').forEach(h => h.classList.toggle('sorted', h.dataset.k === sk));
    };
    drawT();
    $('#dtab')?.querySelector('thead').addEventListener('click', e => { const h = e.target.closest('th'); if (!h) return; sd = sk === h.dataset.k ? -sd : (h.dataset.k === 'name' ? 1 : -1); sk = h.dataset.k; cache.sk = sk; cache.sd = sd; drawT(); });
    $('#dtab')?.querySelector('tbody').addEventListener('click', e => {
      const tr = e.target.closest('tr[data-u]'); if (!tr) return; const u = tr.dataset.u;
      if (d.unit === 'region') { S.F.region = u; S.F.district = ''; } else if (d.unit === 'district') { S.F.district = u; if (S.me.level === 'ministry' && !S.F.region) S.F.region = ''; } else return X.schoolPage(+u);
      vOverview();
    });
    $$('.crumbs [data-c]').forEach(b => b.onclick = () => { Object.assign(S.F, crumbs[+b.dataset.c][1]); vOverview(); });
    const area_ = $('.m-area'); if (area_) bindArea(area_, S.F, vOverview);
    const pickY = y => { S.F.year = y; vOverview(); };
    $('#ychips').onclick = e => { const b = e.target.closest('.ychip'); if (b) pickY(+b.dataset.y); };
    $('#ychart').onclick = e => { const b = e.target.closest('.ybar'); if (b) pickY(+b.dataset.y); };
    $('#yPrev').onclick = () => { const i = years.indexOf(Y); if (i < years.length - 1) pickY(years[i + 1]); };
    $('#yNext').onclick = () => { const i = years.indexOf(Y); if (i > 0) pickY(years[i - 1]); };
    $('#ychips .on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    const yc = $('#ychart'); yc.scrollLeft = yc.scrollWidth;
    if ($('#oPrevG')) $('#oPrevG').onclick = () => pickY(Y - 1);
    $$('[data-gcs]').forEach(b => b.onclick = () => { cache.gcl = +b.dataset.gcs; vOverview(); });
    if ($('#oPend')) $('#oPend').onclick = () => { cache.sf = 'pending'; go('schools'); };
    $('#oRep').onclick = () => { cache.rf = { ...S.F, year: Y }; go('reports'); };
  }

  MAORIF._.views.overview = vOverview;
})();
