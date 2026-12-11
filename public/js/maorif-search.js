// Панели маориф — 3. Ҷустуҷӯи хонанда ва корти пурра.
(() => {
  'use strict';
  const { $, esc, DEST, regionName, fmt, cl, qs, dob, S, cache, api, toast, openModal, banner, areaSelects, bindArea } = MAORIF._;
  const X = MAORIF._;   // бахшҳои дигар (масалан X.schoolPage) — ҳангоми зеркунӣ

  /* ---------- 3. Ҷустуҷӯи хонанда ---------- */
  async function vSearch() {
    const v = cache.qv ??= { q: '', birth_year: '', region: '', district: '' };
    $('#mMain').innerHTML = `${banner('Ҷустуҷӯи хонанда', `Дар ${esc(S.me.scope_label)} — бо ном, насаб, рақами хонанда ё соли таваллуд`)}
      <form class="panel sbig" id="sf"><div class="sbrow"><input name="q" placeholder="Масалан: Раҳимов Аҳмад ё 4F2A91C0" value="${esc(v.q)}" autocomplete="off" autofocus>
        <input name="birth_year" type="number" min="1950" max="2030" placeholder="Соли таваллуд" value="${esc(v.birth_year)}"><button class="btn">🔍 Ёфтан</button></div>
        ${S.me.level !== 'district' ? `<div class="bar" style="margin:12px 0 0">${areaSelects(v)}</div>` : ''}
        <p class="m-lock">🔒 Ҳар ҷустуҷӯ ва ҳар корти кушодашуда бо номи шумо дар журнал сабт мешавад.</p></form>
      <div class="cnt" id="qc"></div><div class="slist" id="ql"></div>`;
    const run = async () => {
      if ((v.q.trim().length < 2) && !v.birth_year) { $('#qc').textContent = ''; $('#ql').innerHTML = ''; return; }
      $('#ql').innerHTML = '<div class="m-loading"><span></span></div>';
      try {
        const rows = await api('/api/m/students?' + qs(v));
        $('#qc').textContent = rows.length >= 300 ? 'Аз 300 зиёд — ҷустуҷӯро дақиқтар кунед' : rows.length + ' натиҷа';
        $('#ql').innerHTML = rows.map(x => X.srow(x, `<span class="sch">🏫 ${esc(x.school_name)}<small>${esc(x.cur_city || '')}</small></span>${curStatus(x)}`)).join('') || '<p class="empty">Ҳеҷ кас ёфт нашуд.</p>';
      } catch (err) { $('#ql').innerHTML = `<p class="empty">${esc(err.message)}</p>`; }
    };
    $('#sf').onsubmit = e => { e.preventDefault(); v.q = e.target.q.value; v.birth_year = e.target.birth_year.value; run(); };
    const ab = $('#sf .bar'); if (ab) bindArea(ab, v, () => { v.q = $('#sf').q.value; v.birth_year = $('#sf').birth_year.value; vSearch(); });
    $('#ql').onclick = e => { const r = e.target.closest('.srow'); if (r) studentCard(+r.dataset.id); };
    if (v.q || v.birth_year) run();
  }
  function curStatus(r) {
    if (r.status === 'graduated') return `<span class="b b-grad">${r.grad_class === 9 ? '📗 синфи 9 · ' : '🎓 '}${r.grad_year}${r.dest_name ? ' → ' + esc(r.dest_name) : ''}</span>`;
    if (r.status === 'transferred') return '<span class="b b-out">рафтааст</span>';
    const g = r.class_num + S.me.year - r.admitted_year;
    return g > 11 ? `<span class="b b-grad">🎓 хатм ${r.admitted_year + 12 - r.class_num}</span>` : `<span class="b">📘 синфи ${cl(Math.max(g, r.class_num), r.class_letter)}</span>`;
  }

  async function studentCard(id) {
    let d; try { d = await api('/api/m/students/' + id); } catch (err) { return toast(err.message); }
    const s = d.student, E = d.enrollments, cur = E[E.length - 1];
    const row = (k, v) => v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : '';
    const addr = [s.address_street, s.address_district, regionName(s.address_region)].filter(Boolean).join(', ');
    const gnow = e => Math.max(e.class_num, e.class_num + S.me.year - e.admitted_year);
    let rib = '';
    if (cur.status === 'active') rib = gnow(cur) > 11 ? `<div class="ribbon grad"><big>🎓</big><div>Мактаби «<b>${esc(cur.school_name)}</b>»-ро соли ${cur.admitted_year + 12 - cur.class_num} хатм кардааст.<small>Ҷойи дохилшавӣ ҳанӯз ворид нашудааст.</small></div></div>`
      : `<div class="ribbon in"><big>📘</big><div>Ҳозир дар «<b>${esc(cur.school_name)}</b>», синфи <b>${cl(gnow(cur), cur.class_letter)}</b> мехонад.</div></div>`;
    if (cur.status === 'transferred') rib = `<div class="ribbon out"><big>↗</big><div>${d.redacted ? 'Аз доираи шумо рафт' : 'Аз мактаб рафт'}: «${esc(cur.school_name)}» → <b>${esc(cur.to_school_name)}</b> (${esc(cur.left_date)}).</div></div>`;
    if (cur.status === 'graduated') rib = `<div class="ribbon grad"><big>${cur.grad_class === 9 ? '📗' : '🎓'}</big><div>Соли ${cur.grad_year} аз «${esc(cur.school_name)}» ${cur.grad_class === 9 ? 'синфи 9-ро ' : ''}хатм кард → ${DEST[cur.dest_type]}: <b>${esc(cur.dest_name)}</b>${cur.dest_note ? ` (${esc(cur.dest_note)})` : ''}.</div></div>`;
    const tl = E.map(e => `<div class="tl ${e.status === 'transferred' ? 'off' : ''}"><h4>${esc(e.school_name)}</h4>
      <p>Қабул: ${esc(String(e.admitted_date || '').includes(e.admitted_year) ? e.admitted_date : ((e.admitted_date || '') + ' ' + (e.retro ? '' : e.admitted_year)).trim() || '—')} · синфи ${cl(e.class_num, e.class_letter)}</p>
      ${e.from_school_name ? `<p>↙ Аз мактаби: <b>${esc(e.from_school_name)}</b></p>` : ''}
      ${e.status === 'transferred' ? `<p>↗ Рафт: ${esc(e.left_date)} · аз синфи <b>${cl(e.left_class || e.class_num, e.left_letter)}</b> ${e.to_school_id ? `ба «<b>${esc(e.to_school_name)}</b>»` : `→ <b>${esc(e.to_school_name)}</b>`} · сабаб: ${esc(e.left_reason)}</p>` : ''}
      ${e.status === 'graduated' ? `<p>${e.grad_class === 9 ? '📗 Хатми синфи 9' : '🎓 Хатми синфи 11'}: ${e.grad_year} · ${DEST[e.dest_type]}: <b>${esc(e.dest_name)}</b>${e.dest_note ? ' (' + esc(e.dest_note) + ')' : ''}</p>` : ''}</div>`).join('');
    const ph = s.has_photo ? `<img class="ph big" src="${window.MOCK_PHOTO ? window.MOCK_PHOTO(id) : '/api/m/students/' + id + '/photo'}" alt="">` : `<div class="ph ini big">${esc((s.familiya || '?')[0] + (s.name || '')[0])}</div>`;
    openModal(`<div class="onlyprint"><b>Маълумотнома</b> · ${esc(S.me.full_name)} · ${new Date().toLocaleDateString('ru-RU')}</div>
      <div class="head">${ph}<div><h2>${esc(s.familiya)} ${esc(s.name)} ${esc(s.otch || '')}</h2><div class="code">№ ${esc(s.code)}${dob(s) ? ' · таваллуд ' + dob(s) : ''}</div></div></div>
      ${rib}<div class="acts"><button class="btn sm ghost" id="mPr">🖨 Чоп</button></div>
      <dl>${row('Суроғаи хона', addr)}${row('Падар', [s.father_name, s.father_phone].filter(Boolean).join(', '))}${row('Модар', [s.mother_name, s.mother_phone].filter(Boolean).join(', '))}${row('Характеристика', s.kharak)}</dl>
      <div class="sec">Таърихи мактабҳо</div>${tl}
      <div class="sec">Таърихи тағйирот</div>${d.log.map(l => `<div class="log"><b>${esc(l.action)}</b> — ${esc(l.school_name)} <small>${fmt(l.created_at)}</small>${l.details ? `<br><small>${esc(l.details)}</small>` : ''}</div>`).join('') || '<p class="cnt">—</p>'}
      ${d.redacted ? '<p class="m-lock">🔒 Хонанда ҳоло берун аз доираи шумо таҳсил мекунад: суроға, телефонҳо ва маълумоти баъд аз рафтанаш пинҳон аст.</p>' : ''}
      <p class="m-lock" style="margin-top:16px">🔒 Танҳо барои дидан. Ин нигоҳ бо номи «${esc(S.me.full_name)}» дар журнал сабт шуд.</p>`);
    $('#mPr').onclick = () => window.print();
  }

  Object.assign(MAORIF._, { studentCard });
  MAORIF._.views.search = vSearch;
})();
