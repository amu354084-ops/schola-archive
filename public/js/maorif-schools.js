// Панели маориф — 2. Мактабҳо: рӯйхат, саҳифаи мактаб, тасдиқ, бастан, пароли нав.
(() => {
  'use strict';
  const { $, $$, esc, SST, regionName, regionShort, lab, fmtD, sInit, cl, qs, dob, NODL, S, cache, api, download, say, toast, openModal, closeModal, banner, loading, setPending, go, areaSelects, bindArea } = MAORIF._;
  const X = MAORIF._;   // бахшҳои дигар (масалан X.schoolPage) — ҳангоми зеркунӣ

  /* ---------- 2. Мактабҳо ---------- */
  async function vSchools() {
    const list = await api('/api/m/schools'), v = cache.sv ??= { q: '', region: '', district: '', status: '' };
    if (cache.sf) { v.status = cache.sf; cache.sf = null; }
    const cnt = s => list.filter(x => !s || x.status === s).length; let slim = 300;
    setPending(cnt('pending'));
    $('#mMain').innerHTML = `${banner('Мактабҳо', `${esc(S.me.scope_label)}: ${list.length} мактаб`)}
      <div class="pills">${[['', 'Ҳама'], ['pending', 'Дар интизори тасдиқ'], ['approved', 'Фаъол'], ['blocked', 'Баста']].map(([k, l]) => `<button class="pill ${v.status === k ? 'on' : ''}" data-s="${k}">${l}<b>${cnt(k)}</b></button>`).join('')}</div>
      <div class="bar"><input id="sq" placeholder="🔍 Ном, шаҳр, директор ё логин…" value="${esc(v.q)}">${areaSelects(v)}</div>
      <div class="cnt" id="scn"></div><div class="grid" id="sgrid"></div>`;
    const draw = () => {
      const q = v.q.toLowerCase();
      const f = list.filter(x => (!v.status || x.status === v.status) && (!v.region || x.region === v.region) && (!v.district || x.city === v.district)
        && `${x.name} ${x.city || ''} ${x.director_name || ''} ${x.login || ''}`.toLowerCase().includes(q));
      $('#scn').textContent = f.length + ' мактаб';
      const all = f.length; f.splice(slim);
      $('#sgrid').innerHTML = (f.map(x => `<article class="scard tilt ${x.status === 'pending' ? 'pend' : x.status === 'blocked' ? 'blk' : ''}" data-id="${x.id}">
        <div class="top2"><span class="sav">${esc(sInit(x.name))}</span><div style="min-width:0"><h3>${esc(x.name)}</h3><small>${esc(x.city || '—')}${x.region ? ', ' + esc(regionShort(x.region)) : ''}</small></div></div>
        <div class="smeta"><span>👤 ${esc(x.director_name || '—')}</span><span class="b ${SST[x.status][1]}">${SST[x.status][0]}</span></div>
        <div class="meta"><span>👥 <b>${x.active_count}</b> хонанда</span><span>сабт: ${fmtD(x.created_at)}</span></div>
        ${x.status === 'pending' ? `<div class="sacts"><button class="btn sm" data-ap="${x.id}">✓ Тасдиқ</button><button class="btn sm red" data-bl="${x.id}">✕ Рад кардан</button></div>` : ''}</article>`).join('') || '<p class="empty" style="grid-column:1/-1">Мактаб ёфт нашуд.</p>') + (all > slim ? `<button class="btn ghost more" id="smore" style="grid-column:1/-1">Боз нишон додан · ${all - slim} мактаби дигар</button>` : '');
      if ($('#smore')) $('#smore').onclick = ev => { ev.stopPropagation(); slim += 300; draw(); };
    };
    draw();
    $('#sq').oninput = e => { v.q = e.target.value; slim = 300; draw(); };
    $$('.pill').forEach(b => b.onclick = () => { v.status = b.dataset.s; vSchools(); });
    bindArea($('#mMain .bar'), v, vSchools);
    $('#sgrid').onclick = async e => {
      const ap = e.target.closest('[data-ap]'), bl = e.target.closest('[data-bl]');
      if (ap) { e.stopPropagation(); try { await api(`/api/m/schools/${ap.dataset.ap}/approve`, 'POST'); toast('Мактаб тасдиқ шуд ✓'); vSchools(); } catch (err) { toast(err.message); } return; }
      if (bl) { e.stopPropagation(); return blockModal(+bl.dataset.bl, list.find(x => x.id === +bl.dataset.bl).name, vSchools); }
      const c = e.target.closest('.scard'); if (c) schoolPage(+c.dataset.id);
    };
  }
  function blockModal(id, name, after) {
    openModal(`<h2 class="t">Бастани «${esc(name)}»</h2><p class="cnt">Мактаби басташуда ворид шуда наметавонад ва дар рӯйхати интиқол нишон дода намешавад. Маълумоти хонандагонаш нест намешавад. Номи мактаб озод мешавад, то мактаби ҳақиқӣ худро сабт карда тавонад.</p>
      <form id="mBlk"><div class="field"><label>Сабаб</label><textarea name="reason" placeholder="Масалан: сабти қалбакӣ, мактаб баста шудааст…"></textarea></div>
      <button class="btn red full">Бастан</button><div class="msg" id="mBlkMsg"></div></form>`);
    $('#mBlk').onsubmit = async e => { e.preventDefault(); try { await api(`/api/m/schools/${id}/block`, 'POST', { reason: e.target.reason.value }); closeModal(); toast('Мактаб баста шуд'); after(); } catch (err) { say($('#mBlkMsg'), err.message, true); } };
  }
  function credModal(title, login, pw, note) {
    openModal(`<h2 class="t">${title}</h2><p class="cnt">${note}</p>
      <div class="cred"><div><small>Логин</small><b>${esc(login)}</b></div><div><small>Пароли муваққатӣ</small><b id="mCredPw">${esc(pw)}</b></div></div>
      <button class="btn full" id="mCopy">📋 Нусха гирифтан</button>
      <p class="cnt" style="margin-top:12px">⚠ Ин парол танҳо ҳозир нишон дода мешавад. Онро бевосита ба соҳибаш диҳед; бори аввал ӯ паролро иваз мекунад.</p>`);
    $('#mCopy').onclick = async () => { try { await navigator.clipboard.writeText(`Логин: ${login}\nПарол: ${pw}`); toast('Нусха гирифта шуд ✓'); } catch { toast('Нусха гирифта нашуд — дастӣ нависед'); } };
  }

  async function schoolPage(id) {
    loading(); window.scrollTo({ top: 0 });
    let d, students;
    try { [d, students] = await Promise.all([api('/api/m/schools/' + id), api(`/api/m/schools/${id}/students`)]); }
    catch (err) { $('#mMain').innerHTML = `<button class="back m-backto" id="spBack">← Бозгашт</button><div class="panel errbox"><h3>Саҳифаи мактаб кушода нашуд</h3><p class="cnt">${esc(err.message)}</p></div>`; $('#spBack').onclick = () => go(S.tab); return; }
    const s = d.school, c = d.counts, stt = d.stats;
    const Y0 = stt.year, by = {}; const R = y => by[y] ??= { adm: 0, gr: 0, out: 0 };
    stt.adm.forEach(r => R(r.y).adm = r.total); stt.gr.forEach(r => { if (r.c !== 9) R(r.y).gr += r.n; }); stt.unrec.forEach(r => R(r.y).gr += r.n); stt.out.forEach(r => R(r.y).out = r.n); R(Y0);
    const minS = Math.max(Math.min(...Object.keys(by).map(Number)), Y0 - 15); for (let y = minS; y <= Y0; y++) R(y);
    const yrs = Object.keys(by).map(Number).filter(y => y <= Y0 && y >= minS).sort((a, b) => a - b), cm = Math.max(1, ...yrs.map(y => Math.max(by[y].adm, by[y].gr, by[y].out)));
    const cls = Array(12).fill(0); stt.now.forEach(x => cls[x.c] = x.n); const cmx = Math.max(1, ...cls);
    const row = (k, v) => v ? `<dt>${k}</dt><dd>${v}</dd>` : '';
    const dl = (k, extra = '') => NODL() ? '' : `<a class="btn ghost sm" data-dl href="/api/m/export/${k}?${qs({ school: id, ...extra })}" download>⬇ ${k === 'students' ? 'Хонандагон' : 'Хатмкунандагон'} (Excel)</a>`;
    $('#mMain').innerHTML = `<button class="back m-backto" id="spBack">← ${({ overview: 'Шарҳи умумӣ', schools: 'Мактабҳо', search: 'Ҷустуҷӯ', audit: 'Журнал' })[S.tab] || 'Бозгашт'}</button>
      ${banner(esc(s.name), `${esc(s.city || '')}${s.region ? ', ' + esc(regionName(s.region)) : ''} · <span class="b ${SST[s.status][1]}">${SST[s.status][0]}</span>`,
        `${s.status === 'pending' ? '<button class="btn sm" id="spAp">✓ Тасдиқ</button>' : ''}${s.status !== 'blocked' ? '<button class="btn sm red" id="spBl">⛔ Бастан</button>' : '<button class="btn sm" id="spUn">↺ Фаъол кардан</button>'}<button class="btn ghost sm" id="spId">✎ Ном / ҷой</button><button class="btn ghost sm" id="spPw">🔑 Пароли нав</button>`)}
      <div class="row m-two">
        <div class="panel"><h3>Маълумот</h3><dl>${row('Директор', esc(s.director_name))}${row('Телефон', esc(s.phone))}${row('Почта', esc(s.email))}${row('Суроға', esc(s.address))}${row('Логин', `<code>${esc(s.login)}</code>`)}${row('Сабт шуд', fmtD(s.created_at))}${s.status_by ? row(s.status === 'blocked' ? 'Баст' : 'Тасдиқ кард', `${esc(s.status_by)}, ${fmtD(s.status_at)}`) : ''}</dl>
          ${s.about ? `<p class="cnt" style="white-space:pre-wrap;margin:0">${esc(s.about)}</p>` : ''}</div>
        <div class="panel"><h3>Ҳозир аз рӯи синф</h3><div class="cbars">${cls.slice(1).map((n, i) => `<div class="cbar"><b>${n || ''}</b><span style="height:${n / cmx * 100}%"></span><small>${i + 1}</small></div>`).join('')}</div></div>
      </div>
      <div class="kpis"><div class="kpi main"><b data-count="${c.active}">${c.active}</b><span>ҳозир мехонанд</span></div>
        <div class="kpi" style="border-top-color:var(--rose)"><b data-count="${c.transferred}">${c.transferred}</b><span>ба мактаби дигар рафтаанд</span></div>
        <div class="kpi" style="border-top-color:var(--green)"><b data-count="${c.graduated}">${c.graduated}</b><span>хатм кардаанд</span></div>
        <div class="kpi"><b data-count="${c.active + c.transferred + c.graduated}">${c.active + c.transferred + c.graduated}</b><span>ҳамагӣ дар архив</span></div></div>
      <div class="panel"><h3>Аз рӯи солҳо</h3><div class="legend"><span><i style="background:linear-gradient(180deg,#6aa1ea,#3a6bb8)"></i>Қабул</span><span><i class="c-college"></i>Хатм</span><span><i style="background:var(--rose)"></i>Интиқол</span></div>
        <div class="ychart">${yrs.map(y => `<div class="ybar" title="${lab(y)}"><span class="bars"><i class="ba" style="height:${by[y].adm / cm * 100}%"></i><i class="bg" style="height:${by[y].gr / cm * 100}%"></i><i class="bo" style="height:${by[y].out / cm * 100}%"></i></span><small>${String(y).slice(2)}–${String(y + 1).slice(2)}</small></div>`).join('')}</div></div>
      <div class="panel" id="spNews"><h3>📰 Хабарҳо ва маҷлисҳои мактаб</h3><div class="m-loading"><span></span></div></div>
      <div class="panel"><div class="trow"><h3 style="margin:0">Хонандагон</h3><div class="bacts">${dl('students')}${dl('graduates', { year: Y0 - 1 })}</div></div>
        <div class="pills" style="margin-top:14px">${[['', 'Ҳама'], ['active', 'Ҳозир'], ['transferred', 'Рафтаанд'], ['graduated', 'Хатм']].map(([k, l]) => `<button class="pill ${k === '' ? 'on' : ''}" data-ss="${k}">${l}<b>${students.filter(x => !k || x.eff === k).length}</b></button>`).join('')}</div>
        <input id="spq" placeholder="🔍 Ном, насаб ё рақами хонанда…" style="margin-bottom:12px">
        <div class="slist" id="spl"></div></div>`;
    let sf = '';
    const draw = () => {
      const q = $('#spq').value.toLowerCase();
      const v = students.filter(x => (!sf || x.eff === sf) && `${x.familiya} ${x.name} ${x.otch || ''} ${x.code}`.toLowerCase().includes(q));
      $('#spl').innerHTML = v.slice(0, 400).map(x => srow(x, x.eff === 'transferred' ? `<span class="b b-out">↗ ${esc(x.to_school_name || '')}</span>` : x.eff === 'graduated' ? `<span class="b b-grad">${x.status === 'graduated' && x.grad_class === 9 ? '📗 синфи 9 · ' : '🎓 '}${x.grad_year || (x.admitted_year + 12 - x.class_num)}${x.dest_name ? ' → ' + esc(x.dest_name) : ''}</span>` : `<span class="b">📘 синфи ${cl(Math.max(x.class_num, x.class_num + Y0 - x.admitted_year), x.class_letter)}</span>`)).join('') + (v.length > 400 ? `<p class="cnt">… ва боз ${v.length - 400}. Ҷустуҷӯро дақиқтар кунед.</p>` : '') || '<p class="empty">Хонанда ёфт нашуд.</p>';
    };
    draw();
    $('#spq').oninput = draw;
    $$('[data-ss]').forEach(b => b.onclick = () => { sf = b.dataset.ss; $$('[data-ss]').forEach(z => z.classList.toggle('on', z === b)); draw(); });
    $('#spl').onclick = e => { const r = e.target.closest('.srow'); if (r) X.studentCard(+r.dataset.id); };
    $('#spBack').onclick = () => go(S.tab);
    // Хабарҳо аз сайти оммавии мактаб (танҳо барои мактаби тасдиқшуда)
    (async () => {
      const box = $('#spNews'); if (!box || typeof NEWS === 'undefined') return;
      if (s.status !== 'approved') { box.innerHTML = '<h3>📰 Хабарҳо ва маҷлисҳои мактаб</h3><p class="cnt">Сайти мактаб пас аз тасдиқ кушода мешавад.</p>'; return; }
      try {
        const n = await api(`/api/public/school/${encodeURIComponent(s.login)}/news`), all = [...n.upcoming, ...n.items].slice(0, 6);
        box.innerHTML = `<div class="trow"><h3 style="margin:0">📰 Хабарҳо ва маҷлисҳои мактаб</h3>${window.NO_SITE ? '' : `<a class="btn ghost sm" href="/s/${encodeURIComponent(s.login)}" target="_blank">Сайти мактаб ↗</a>`}</div>
          <div class="nwl" style="margin-top:12px">${all.map(x => NEWS.card(x, { today: n.today, short: true })).join('') || '<p class="cnt">Мактаб ҳанӯз хабар нагузоштааст.</p>'}</div>`;
      } catch { box.innerHTML = '<h3>📰 Хабарҳо ва маҷлисҳои мактаб</h3><p class="cnt">Бор нашуд.</p>'; }
    })();
    $$('#mMain a[data-dl]').forEach(a => a.onclick = e => { e.preventDefault(); download(a.href, 'report.xlsx'); });
    const act = async (a, msg) => { try { await api(`/api/m/schools/${id}/${a}`, 'POST'); toast(msg); schoolPage(id); } catch (err) { toast(err.message); } };
    if ($('#spAp')) $('#spAp').onclick = () => act('approve', 'Мактаб тасдиқ шуд ✓');
    if ($('#spUn')) $('#spUn').onclick = () => act('unblock', 'Мактаб аз нав фаъол шуд');
    if ($('#spBl')) $('#spBl').onclick = () => blockModal(id, s.name, () => schoolPage(id));
    $('#spId').onclick = () => idModal(s, () => schoolPage(id));
    $('#spPw').onclick = () => {
      openModal(`<h2 class="t">Пароли нав барои «${esc(s.name)}»</h2><p class="cnt">Агар директор паролро фаромӯш карда бошад. Пароли кӯҳна дигар кор намекунад; мактаб бори аввал пароли худро иваз мекунад.</p><button class="btn full" id="mPwGo">Пароли нав сохтан</button>`);
      $('#mPwGo').onclick = async () => { try { const r = await api(`/api/m/schools/${id}/reset-password`, 'POST'); credModal('Пароли нави мактаб', r.login, r.password, `${esc(s.name)}<br><small>Рамзи амниятии мактаб низ тоза шуд — директор баъд аз даромад пароли худ ва рамзи навро мегузорад.</small>`); } catch (err) { toast(err.message); } };
    };
  }
  // Ислоҳи ном, рақам ё ҷойгиршавии мактаб (агар директор ҳангоми сабт хато карда бошад)
  function idModal(s, after) {
    const KIND = [['school', 'Мактаб №'], ['gym', 'Гимназия №'], ['lyc', 'Лицей №'], ['boarding', 'Мактаб-интернат №'], ['other', 'Дигар (бо ном)']];
    const regs = S.me.level === 'ministry' ? GEO : GEO.filter(r => r.key === S.me.region);
    openModal(`<h2 class="t">Ислоҳи номи мактаб</h2><p class="cnt">Ҳозир: <b>${esc(s.name)}</b>, ${esc(s.city || '')}. Номи нав дар ҳамаи сабтҳои хонандагон низ иваз мешавад.</p>
      <form id="idf"><div class="row r2"><div class="field"><label>Вилоят</label><select name="region">${regs.map(r => `<option value="${r.key}" ${r.key === s.region ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Шаҳр / ноҳия</label><select name="district"></select></div></div>
      <div class="row r2"><div class="field"><label>Намуд</label><select name="kind">${KIND.map(([k, l]) => `<option value="${k}" ${k === (s.kind || 'school') ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field" data-n><label>Рақам</label><input name="number" type="number" min="1" max="999" value="${esc(s.number ?? '')}"></div>
      <div class="field hidden" data-c><label>Ном</label><input name="custom_name" value="${s.kind === 'other' ? esc(s.name) : ''}"></div></div>
      <button class="btn full">Захира кардан</button><div class="msg" id="idm"></div></form>`);
    const f = $('#idf');
    const fill = () => { const ds = GEO.find(r => r.key === f.region.value)?.districts || []; f.district.innerHTML = ds.filter(d => S.me.level !== 'district' || d === S.me.district).map(d => `<option ${d === s.city ? 'selected' : ''}>${esc(d)}</option>`).join(''); };
    const kind = () => { const o = f.kind.value === 'other'; f.querySelector('[data-n]').classList.toggle('hidden', o); f.querySelector('[data-c]').classList.toggle('hidden', !o); };
    f.region.onchange = fill; f.kind.onchange = kind; fill(); kind();
    f.onsubmit = async e => { e.preventDefault(); try { await api(`/api/m/schools/${s.id}/identity`, 'PUT', Object.fromEntries(new FormData(f))); closeModal(); toast('Ном ислоҳ шуд ✓'); after(); } catch (err) { say($('#idm'), err.message, true); } };
  }
  const srow = (x, badge) => `<div class="srow" data-id="${x.id}"><span class="ph ini">${esc((x.familiya || '?')[0] + (x.name || '')[0])}</span>
    <div class="sx"><b>${esc(x.familiya)} ${esc(x.name)} ${esc(x.otch || '')}</b><small>${dob(x) ? 'т. ' + dob(x) + ' · ' : ''}№ ${esc(x.code)}</small></div><div class="sb">${badge}</div></div>`;

  Object.assign(MAORIF._, { schoolPage, credModal, srow });
  MAORIF._.views.schools = vSchools;
})();
