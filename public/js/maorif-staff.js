// Панели маориф — 5. Кормандон: ҳисобҳои вазорат, вилоят ва ноҳия.
(() => {
  'use strict';
  const { $, $$, esc, LEVEL, regionName, fmt, S, api, say, toast, openModal, closeModal, banner } = MAORIF._;
  const X = MAORIF._;   // бахшҳои дигар (масалан X.schoolPage) — ҳангоми зеркунӣ
  // Тасдиқ дар равзанаи худи сайт (на confirm-и браузер: баъзе браузерҳо ва барномаҳои дарунсохт онро нишон намедиҳанд — тугма «кор намекард»)
  const ask = (title, text, btn, red) => new Promise(ok => {
    openModal(`<h2 class="t">${title}</h2><p class="cnt">${text}</p><button class="btn ${red ? 'red' : ''} full" id="askOk">${btn}</button>`);
    $('#askOk').onclick = () => { closeModal(); ok(true); };
  });

  /* ---------- 5. Кормандон ---------- */
  async function vStaff() {
    const list = await api('/api/m/officials');
    const grp = { ministry: [], region: [], district: [] }; list.forEach(o => grp[o.level].push(o));
    const units = GEO.reduce((n, r) => n + (S.me.level === 'ministry' || r.key === S.me.region ? r.districts.length + (S.me.level === 'ministry' ? 1 : 0) : 0), 0);
    const have = new Set(list.filter(o => o.active && o.level !== 'ministry').map(o => o.level + '|' + o.region + '|' + (o.level === 'district' ? o.district : '')));
    const missing = units - [...have].filter(k => S.me.level === 'ministry' || k.split('|')[1] === S.me.region).length;
    $('#mMain').innerHTML = `${banner('Кормандон', S.me.level === 'ministry' ? 'Ҳисобҳои вазорат, раёсатҳои вилоят ва шӯъбаҳои ноҳия' : `Шӯъбаҳои маорифи ${esc(regionName(S.me.region))}`, '<button class="btn gold" id="stNew">＋ Корманди нав</button>')}
      <div class="panel bulkp"><div class="bulkh"><span class="bulki">🗝</span><div><h3>Ҳисобҳо барои ҳамаи ${S.me.level === 'ministry' ? 'вилоятҳо ва шаҳру ноҳияҳо' : 'шаҳру ноҳияҳои вилоят'}</h3>
        <p class="cnt">${missing > 0 ? `Ҳоло <b>${missing}</b> аз ${units} ${S.me.level === 'ministry' ? 'раёсат ва шӯъба' : 'шӯъба'} ҳисоби фаъол надоранд. Бо як пахш ба ҳар кадом логин ва пароли муваққатӣ сохта мешавад —
          рӯйхатро ҳамчун Excel ё варақаҳои чопӣ мегиред. Бори аввал ҳар корманд пароли худро мегузорад.` : `Ҳамаи ${units} ${S.me.level === 'ministry' ? 'раёсат ва шӯъба' : 'шӯъба'} ҳисоби фаъол доранд ✓`}</p></div>
        ${missing > 0 ? `<button class="btn gold" id="stBulk">⚡ Сохтани ${missing} ҳисоб</button>` : ''}</div></div>
      <div class="bar"><input id="stQ" placeholder="🔍 Ҷустуҷӯ: ном, логин, шаҳр ё ноҳия" autocomplete="off"></div>
      ${Object.entries(grp).filter(([, a]) => a.length).map(([lv, a]) => `<div class="panel stgrp"><h3>${LEVEL[lv]} <small class="cnt">· ${a.length}</small></h3><div class="ofl">${a.map(o => `<div class="ofr ${o.active ? '' : 'off'}" data-q="${esc([o.full_name, o.login, o.position, o.district, regionName(o.region)].filter(Boolean).join(' ').toLowerCase())}">
        <span class="sav">${esc((o.full_name.match(/\p{L}/gu) || ['?']).slice(0, 1).join(''))}</span>
        <div class="ofx"><b>${esc(o.full_name)}${o.id === S.me.id ? ' <span class="b b-in">шумо</span>' : ''}</b><small>${esc(o.position || '')}${o.position ? ' · ' : ''}${o.level === 'ministry' ? 'ҳамаи ҷумҳурӣ' : esc(o.district || regionName(o.region))}</small>
          <small><code>${esc(o.login)}</code> · ${o.last_login ? 'охирин даромад ' + fmt(o.last_login) : 'ҳанӯз ворид нашудааст'}${o.must_change_pw ? ' · <span class="b b-wait">пароли муваққатӣ</span>' : ''}${o.active ? '' : ' · <span class="b b-out">баста</span>'}</small></div>
        ${o.id !== S.me.id && (S.me.level === 'ministry' || o.level === 'district') ? `<div class="ofa"><button class="btn ghost sm" data-rp="${o.id}">🔑 Пароли нав</button><button class="btn sm ${o.active ? 'red' : ''}" data-tg="${o.id}">${o.active ? 'Бастан' : 'Фаъол кардан'}</button></div>` : ''}</div>`).join('')}</div></div>`).join('')}`;
    $('#stNew').onclick = newOfficial;
    if ($('#stBulk')) $('#stBulk').onclick = () => bulk(missing);
    $('#stQ').oninput = () => { const t = $('#stQ').value.trim().toLowerCase();
      $$('#mMain .ofr').forEach(r => r.classList.toggle('hidden', !!t && !r.dataset.q.includes(t)));
      $$('#mMain .stgrp').forEach(g => g.classList.toggle('hidden', !!t && !g.querySelector('.ofr:not(.hidden)'))); };
    $('#mMain').onclick = async e => {
      const rp = e.target.closest('[data-rp]'), tg = e.target.closest('[data-tg]');
      try {
        if (rp) { const o = list.find(x => x.id === +rp.dataset.rp); await ask('Пароли нав', `Барои «${esc(o.full_name)}» пароли нав сохта шавад? Пароли ҳозираи ӯ дигар кор намекунад.`, 'Сохтани пароли нав'); const r = await api(`/api/m/officials/${o.id}/reset-password`, 'POST'); X.credModal('Пароли нав', r.login, r.password, esc(o.full_name)); vStaff(); }
        if (tg) { const o = list.find(x => x.id === +tg.dataset.tg); if (o.active) await ask('Бастани ҳисоб', `Ҳисоби «${esc(o.full_name)}» баста шавад? Ӯ дигар ворид шуда наметавонад (баъдан аз нав фаъол кардан мумкин аст).`, 'Бастан', true); const r = await api(`/api/m/officials/${tg.dataset.tg}/toggle`, 'POST'); toast(r.active ? 'Ҳисоб фаъол шуд' : 'Ҳисоб баста шуд'); vStaff(); }
      } catch (err) { toast(err.message); }
    };
  }
  function newOfficial() {
    const lv = S.me.level === 'ministry' ? ['ministry', 'region', 'district'] : ['district'];
    openModal(`<h2 class="t">Корманди нав</h2><p class="cnt">Пароли муваққатӣ худкор сохта мешавад. Корманд бори аввал онро иваз мекунад.</p>
      <form id="nof"><div class="field"><label>Сатҳ</label><select name="level">${lv.map(l => `<option value="${l}" ${l === 'district' ? 'selected' : ''}>${LEVEL[l]}</option>`).join('')}</select></div>
      <div class="row r2" id="nofArea"><div class="field" data-f="r"><label>Вилоят</label><select name="region" ${S.me.level === 'region' ? 'disabled' : ''}>${GEO.map(r => `<option value="${r.key}" ${(S.me.region || 'sughd') === r.key ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></div>
        <div class="field" data-f="d"><label>Шаҳр / ноҳия</label><select name="district"></select></div></div>
      <div class="field"><label>Ному насаб</label><input name="full_name" placeholder="Масалан: Ҳасанова Малика"></div>
      <div class="field"><label>Вазифа <span class="hint">(ихтиёрӣ)</span></label><input name="position" placeholder="Масалан: Мутахассиси шӯъба"></div>
      <div class="field"><label>Логин <span class="hint">(лотинӣ)</span></label><input name="login" autocapitalize="none" spellcheck="false" placeholder="masalan: khujand.hasanova"></div>
      <button class="btn full">Сохтан</button><div class="msg" id="nofMsg"></div></form>`);
    const f = $('#nof');
    const sync = () => {
      const L = f.level.value; f.querySelector('[data-f=r]').classList.toggle('hidden', L === 'ministry'); f.querySelector('[data-f=d]').classList.toggle('hidden', L !== 'district');
      const reg = S.me.level === 'region' ? S.me.region : f.region.value;
      f.district.innerHTML = (GEO.find(r => r.key === reg)?.districts || []).map(d => `<option>${esc(d)}</option>`).join('');
    };
    f.level.onchange = sync; f.region.onchange = sync; sync();
    const TR = { а: 'a', б: 'b', в: 'v', г: 'g', ғ: 'gh', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', ӣ: 'i', й: 'y', к: 'k', қ: 'q', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ӯ: 'u', ф: 'f', х: 'x', ҳ: 'h', ч: 'ch', ҷ: 'j', ш: 'sh', ъ: '', э: 'e', ю: 'yu', я: 'ya' };
    let touched = false; f.login.oninput = () => { touched = true; f.login.value = f.login.value.toLowerCase().replace(/[^a-z0-9_.-]/g, ''); };
    f.full_name.oninput = () => { if (!touched) f.login.value = f.full_name.value.toLowerCase().split(/\s+/).slice(0, 2).map(w => [...w].map(c => TR[c] ?? c).join('').replace(/[^a-z0-9]/g, '')).filter(Boolean).reverse().join('.').slice(0, 30); };
    f.onsubmit = async e => {
      e.preventDefault();
      const b = { level: f.level.value, region: S.me.level === 'region' ? S.me.region : f.region.value, district: f.district.value, full_name: f.full_name.value, position: f.position.value, login: f.login.value };
      try { const r = await api('/api/m/officials', 'POST', b); X.credModal('Ҳисоб сохта шуд', r.login, r.password, `${esc(b.full_name)} — ${LEVEL[b.level]}`); vStaff(); }
      catch (err) { say($('#nofMsg'), err.message, true); }
    };
  }

  /* ---------- Ҳисобҳо барои ҳамаи минтақаҳо якбора ---------- */
  function bulk(n) {
    openModal(`<h2 class="t">Сохтани ${n} ҳисоб</h2>
      <p class="cnt">Барои ҳар ${S.me.level === 'ministry' ? 'раёсати вилоят ва ҳар шӯъбаи шаҳр/ноҳия' : 'шӯъбаи шаҳр/ноҳияи вилоят'}, ки ҳоло ҳисоби фаъол надорад, логин ва пароли муваққатӣ сохта мешавад
        (масалан <code>sh-khujand</code>, <code>n-asht</code>${S.me.level === 'ministry' ? ', <code>vil-sughd</code>' : ''}). Номи ҳисоб — «Шӯъбаи маорифи …»; корманд баъд номи худро дар «Ҳисоби ман» менависад.</p>
      <p class="cnt">⚠ Паролҳо <b>танҳо як бор</b> нишон дода мешаванд — дарҳол Excel-ро боргиред ё чоп кунед.</p>
      <button class="btn gold full" id="bkGo">⚡ Сохтан</button><div class="msg" id="bkM"></div>`);
    $('#bkGo').onclick = async () => {
      $('#bkGo').disabled = true; $('#bkGo').textContent = 'Сохта мешавад… (то 20 сония)';
      try { const r = await api('/api/m/officials/bulk', 'POST'); showCreds(r); vStaff(); }
      catch (err) { $('#bkGo').disabled = false; $('#bkGo').textContent = '⚡ Сохтан'; say($('#bkM'), err.message, true); }
    };
  }
  // Натиҷа: ҷадвали логину паролҳо + Excel, чоп ва нусха. Тиреза то тасдиқ баста намешавад.
  function showCreds(r) {
    const rows = r.created, site = `${location.origin}/maorif`;
    const area = x => x.level === 'region' ? x.region_name : `${x.district} <small>${esc(x.region_name)}</small>`;
    openModal(`<h2 class="t">✓ Сохта шуд: ${rows.length} ҳисоб</h2>
      <p class="cnt">${r.skipped.length ? `${r.skipped.length} минтақа аллакай ҳисоб дошт — ба онҳо даст нарасондем. ` : ''}Пароли муваққатиро ба ҳар шӯъба <b>ҷудо</b> диҳед. Суроғаи даромад: <code>${esc(site)}</code></p>
      <div class="credacts"><button class="btn gold" id="crX">⬇ Excel</button><button class="btn" id="crP">🖨 Чоп (варақаҳо)</button><button class="btn ghost" id="crC">📋 Нусха</button></div>
      <div class="credtbl"><table><thead><tr><th>№</th><th>Минтақа</th><th>Логин</th><th>Пароли муваққатӣ</th></tr></thead><tbody>
        ${rows.map((x, i) => `<tr><td>${i + 1}</td><td>${area(x)}</td><td><code>${esc(x.login)}</code></td><td><code class="pw">${esc(x.password)}</code></td></tr>`).join('')}</tbody></table></div>
      <p class="cnt warnline">⚠ Пас аз пӯшидани ин тиреза паролҳоро дигар дидан мумкин нест (танҳо «🔑 Пароли нав» сохтан мумкин).</p>
      <button class="btn full" id="crOk">Ман рӯйхатро нигоҳ доштам — пӯшидан</button>`, true);
    $('#mBody').closest('.box').classList.add('wide');
    $('#crOk').onclick = () => { $('#mBody').closest('.box').classList.remove('wide'); closeModal(); };
    $('#crC').onclick = async () => { try { await navigator.clipboard.writeText(rows.map(x => `${x.level === 'region' ? x.region_name : x.district}\tЛогин: ${x.login}\tПарол: ${x.password}`).join('\n')); toast('Нусха гирифта шуд ✓'); } catch { toast('Нусха гирифта нашуд — Excel-ро истифода баред'); } };
    $('#crX').onclick = async () => {
      try {
        const res = await fetch('/api/m/officials/sheet', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rows }) });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Файл омода нашуд');
        if (await UX.save(await res.blob(), 'Ҳисобҳои маориф.xlsx')) toast('Файл боргирӣ шуд ✓');
      } catch (err) { toast(err.message); }
    };
    $('#crP').onclick = () => printCreds(rows, site);
  }
  // Варақаҳои чопӣ: барои ҳар шӯъба як корт (буридан ва супоридан)
  function printCreds(rows, site) {
    const w = document.createElement('div'); w.className = 'credprint';
    w.innerHTML = `<h1>АРХИВ — ҳисобҳои мақомоти маориф</h1><p>Суроғаи даромад: <b>${esc(site)}</b> · Бори аввал пароли худро гузоред.</p><div class="credcards">${rows.map(x => `<div class="credcard">
      <small>${esc(x.level_name)}</small><b>${esc(x.level === 'region' ? x.region_name : x.district)}</b>${x.level === 'district' ? `<i>${esc(x.region_name)}</i>` : ''}
      <dl><dt>Суроға</dt><dd>${esc(site)}</dd><dt>Логин</dt><dd><code>${esc(x.login)}</code></dd><dt>Пароли муваққатӣ</dt><dd><code>${esc(x.password)}</code></dd></dl></div>`).join('')}</div>`;
    document.body.appendChild(w); document.body.classList.add('printing-creds');
    const done = () => { document.body.classList.remove('printing-creds'); w.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done); window.print(); setTimeout(() => { if (document.body.contains(w)) done(); }, 60000);
  }

  MAORIF._.views.staff = vStaff;
})();
