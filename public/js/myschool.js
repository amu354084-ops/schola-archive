// «Мактаби ман»: маълумот, парол, рамзи амниятӣ, нусхаи эҳтиётӣ, хабарҳо ва маҷлисҳо.
/* ---------- Мактаби ман (танҳо директор) ---------- */
async function viewSchool() {
  const s = await api('/api/school'), url = `${window.SITE_BASE ?? location.origin}/s/${s.slug}`;   // дар файли намоиш суроғаи сервер нест
  const t = (n, l, v) => `<div class="field"><label>${l}</label><input name="${n}" value="${esc(v)}"></div>`;
  $('#main').innerHTML = `${banner('Мактаби ман', 'Маълумоти мактаб, хабарҳо ва сайти оммавӣ')}${s.has_pin ? '' : `<div class="secnote"><span>🔐</span><p><b>Рамзи амниятӣ гузоред.</b> Бе он ҳар касе, ки дар назди компютери кушода нишинад ва паролро донад, пароли мактабро иваз карда метавонад.</p><button class="btn gold sm" id="secGo">Гузоштан</button></div>`}<div class="cnt">Сайти мактаби шумо: <a class="link" href="${url}" target="_blank">${url}</a></div>
  <div class="panel" id="nwp"><div class="trow"><h3 style="margin:0">📰 Хабарҳо ва маҷлисҳо</h3><button class="btn gold sm" id="nwAdd">+ Хабар ё маҷлис</button></div>
   <p class="cnt">Дар сайти мактаб нишон дода мешаванд — волидайн ва ҳама онҳоро бе логин мебинанд. Маҷлисҳои наздик дар сайт дар боло ҷудо меистанд.</p>
   <div class="nwl" id="nwl"></div></div>
  <form class="panel" id="scf"><h3>Маълумоти мактаб</h3><div class="cnt" style="margin-top:0">${s.identity_locked ? '🔒 Ном, рақам ва ҷойгиршавии мактабро танҳо шӯъбаи маориф иваз карда метавонад. Агар хато бошад, ба шӯъбаи маорифи худ муроҷиат кунед.' : 'Вилоят, шаҳр ва рақам тавре сабт мешаванд, ки як мактаб ду бор пайдо нашавад.'}</div>${identityFields({ region: s.region, city: s.city, kind: s.kind, number: s.number, custom_name: s.kind === 'other' ? s.name : '' })}${t('director_name', 'Директор', s.director_name)}
  ${t('address', 'Суроға', s.address)}<div class="row r2">${t('phone', 'Телефон', s.phone)}${t('email', 'Почтаи электронӣ', s.email)}</div>
  <div class="field"><label>Дар бораи мактаб</label><textarea name="about" style="min-height:110px">${esc(s.about)}</textarea></div>
  <button class="btn">Захира кардан</button><div class="msg" id="sm1"></div></form>
  ${window.NO_DL ? '' : `<div class="panel"><h3>Нусхаи эҳтиётӣ</h3><p class="cnt" style="margin-top:-4px">Ҳамаи маълумоти хонандагони мактаби шумо (бо таърихи мактабҳо ва тағйирот) ҳамчун як файл боргирӣ мешавад. Онро гоҳ-гоҳ дар компютер ё флешка нигоҳ доред. Суратҳо ба ин файл дохил намешаванд.</p>
   <a class="btn" href="/api/export" id="expBtn" download>⬇ Боргирии ҳамаи маълумоти мактаб</a></div>`}
  ${secPanel(s)}
  <div class="panel" id="lgp"><div class="trow"><h3 style="margin:0">🕘 Даромадҳои охирин</h3><button class="btn red sm" id="lgAll">Аз ҳама дастгоҳҳо баромадан</button></div>
   <p class="cnt">Агар даромадеро бинед, ки шумо накардаед, «Аз ҳама дастгоҳҳо баромадан»-ро пахш кунед ва паролро иваз кунед.</p><div id="lgl" class="cnt">…</div></div>`;
  bindIdentity($('#scf'), { city: s.city });
  loadNews(); loadLogins();
  if ($('#expBtn')) $('#expBtn').onclick = e => { e.preventDefault(); download('/api/export', 'arxiv.json'); };
  if (s.identity_locked) ['region', 'district', 'kind', 'number', 'custom_name'].forEach(n => { const el = $('#scf').elements[n]; if (el) el.disabled = true; });
  $('#scf').onsubmit = async e => { e.preventDefault(); const body = fd(e.target); ['region', 'district', 'kind', 'number', 'custom_name'].forEach(n => { const el = e.target.elements[n]; if (el) body[n] = el.value; }); try { await api('/api/school', 'PUT', body); say($('#sm1'), 'Захира шуд ✓'); toast('Маълумоти мактаб захира шуд ✓'); me = await api('/api/me'); $('#schoolName').textContent = me.name; } catch (err) { say($('#sm1'), err.message, true); } };
  bindSecurity(s);
}

/* ---------- Таърихи даромадҳо ва «аз ҳама дастгоҳҳо баромадан» ---------- */
const device = ua => {
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iPhone / iPad' : /Windows/i.test(ua) ? 'Windows' : /Mac OS/i.test(ua) ? 'Mac' : /Linux/i.test(ua) ? 'Linux' : '';
  const br = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /YaBrowser/.test(ua) ? 'Yandex' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  return [br, os].filter(Boolean).join(' · ') || 'Дастгоҳи номаълум';
};
async function loadLogins() {
  const box = $('#lgl'); if (!box) return;
  try {
    const rows = await api('/api/school/logins', 'GET', undefined, true);
    box.innerHTML = rows.length ? `<div style="overflow-x:auto"><table class="st" style="margin-top:0"><thead><tr><th>Вақт</th><th>Дастгоҳ</th><th>IP</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${fmt(r.at)}${i === 0 ? ' <span class="b b-grad">охирин</span>' : ''}</td><td>${esc(device(r.agent || ''))}</td><td><code>${esc(r.ip || '')}</code></td></tr>`).join('')}</tbody></table></div>` : 'Ҳанӯз сабт нашудааст.';
  } catch (err) { box.textContent = err.message; }
  $('#lgAll').onclick = async () => {
    if (!await ask('Ҳамаи дастгоҳҳои дигар, ки ба ҳисоби мактаб ворид шудаанд, фавран баромада мешаванд. Шумо дар ҳамин компютер мемонед.', 'Аз ҳама дастгоҳҳо баромадан')) return;
    try { await api('/api/school/logout-all', 'POST'); toast('Дастгоҳҳои дигар баромада шуданд ✓'); } catch (err) { toast(err.message); }
  };
}

/* ---------- Амнияти ҳисоб: парол ва рамзи амниятӣ ---------- */
// Рамзи амниятӣ (6 рақам) — қулфи дуюм: бе он пароли мактабро иваз кардан мумкин нест (ҳангоми даромад пурсида намешавад).
// Ҳама чиз дар тирезаҳои кӯтоҳи қадам ба қадам (UX.pinFlow): рақамҳо худкор мегузаранд, тугма пахш кардан лозим нест.
const pwIn = (n, l, ac) => `<div class="field"><label>${l}</label><div class="pwrap"><input type="password" name="${n}" autocomplete="${ac}"><button type="button" class="eye" aria-label="Нишон додан">👁</button></div></div>`;
const dmy = d => d ? new Date(d).toLocaleDateString('ru-RU') : '';
const FORGOT = 'Ба шӯъбаи маорифи худ муроҷиат кунед: онҳо пароли нави мактабро медиҳанд ва рамз тоза мешавад. Баъд рамзи нав мегузоред.';
function secPanel(s) {
  return `<div class="panel secpan" id="secp"><div class="sech"><span class="secshield ${s.has_pin ? 'on' : ''}">🛡</span><div><h3>Амнияти ҳисоб</h3>
    <p>${s.has_pin ? '<b class="ok">✓ Ҳисоб бо ду қулф ҳифз шудааст.</b> Пароли мактабро бе рамзи амниятӣ иваз кардан мумкин нест.' : '<b class="wn">Ҳоло танҳо як қулф — парол.</b> Рамзи амниятии 6-рақама гузоред — як дақиқа вақт мегирад. Баъд ҳатто касе, ки паролро донад, онро бе рамз иваз карда наметавонад.'}</p></div></div>
   <div class="seclist">
    <div class="secrow"><span class="secic">🔐</span><div><b>Рамзи амниятӣ</b><small>${s.has_pin ? `6 рақам · фаъол аз ${dmy(s.pin_set_at)}` : 'Гузошта нашудааст'}</small></div>
     <button type="button" class="btn ${s.has_pin ? 'ghost' : 'gold'} sm" id="pinGo">${s.has_pin ? 'Иваз кардан' : 'Гузоштан'}</button></div>
    <div class="secrow"><span class="secic">🔑</span><div><b>Парол</b><small>${s.pw_changed_at ? 'Охирин бор иваз шуд: ' + dmy(s.pw_changed_at) : 'Пароли ҳисоби мактаб'}</small></div>
     <button type="button" class="btn ghost sm" id="pwGo">Иваз кардан</button></div>
   </div>
   <p class="sechint">Рамзро ба касе нагӯед ва онро ҷудо аз парол нигоҳ доред. Агар фаромӯш кунед, шӯъбаи маориф пароли нав медиҳад —
    рамз тоза мешавад ва шумо рамзи нав мегузоред.</p></div>`;
}
function bindSecurity(s) {
  if ($('#secGo')) $('#secGo').onclick = () => pinWizard(s);
  $('#pinGo').onclick = () => pinWizard(s);
  $('#pwGo').onclick = () => pwWizard(s);
}
function swOpen() { openModal('<div class="sw" id="sw"></div>'); return $('#sw'); }
function swDone(box, title, sub) { UX.sw.done(box, title, sub, closeModal); toast(title + ' ✓'); if (tab === 'school') viewSchool(); }
function pinWizard(s) {
  const box = swOpen();
  UX.pinFlow({ box, has: !!s.has_pin, api, base: '/api/school', forgot: FORGOT,
    onStale: () => { s.has_pin = true; pinWizard(s); },
    onDone: t => { s.has_pin = true; swDone(box, t, 'Акнун пароли мактабро танҳо бо ин рамз иваз кардан мумкин аст. Рамзро ба касе нагӯед.'); } });
}
// Иваз кардани парол: пароли ҳозира ва нав → (агар бошад) рамзи амниятӣ, ки бо рақами охирин худкор тасдиқ мешавад
function pwWizard(s) {
  const box = swOpen(), has = !!s.has_pin, total = has ? 2 : 1, st = { old: '', nw: '' }, { head, foot, leftMsg, lock } = UX.sw;
  const form = (msg, field) => {
    box.innerHTML = head('🔑', 'Иваз кардани парол', 'Пароли нав — ақаллан 8 аломат. Ҳарф, рақам ва аломатҳоро омехта кунед.', 0, total)
      + `<form id="swf" novalidate>${pwIn('old_password', 'Пароли ҳозира', 'current-password')}${pwIn('new_password', 'Пароли нав', 'new-password')}${pwIn('new2', 'Такрори пароли нав', 'new-password')}
        <button class="btn gold full">${has ? 'Идома →' : 'Иваз кардани парол'}</button></form><div class="msg" id="swm" role="alert"></div>`;
    const f = $('#swf'), m = $('#swm');
    if (st.old) f.old_password.value = st.old;
    if (st.nw) { f.new_password.value = st.nw; f.new2.value = st.nw; f.new_password.dispatchEvent(new Event('input', { bubbles: true })); }
    if (msg) say(m, msg, true);
    setTimeout(() => (f[field] || (st.old ? f.new_password : f.old_password)).focus(), 60);
    f.onsubmit = e => {
      e.preventDefault(); const v = fd(f), no = (t, n) => { say(m, t, true); f[n].focus(); };
      if (!v.old_password) return no('Пароли ҳозираро нависед', 'old_password');
      if ((v.new_password || '').length < 8) return no('Пароли нав бояд ақаллан 8 аломат бошад', 'new_password');
      if (v.new_password === v.old_password) return no('Пароли нав бояд аз пароли кӯҳна фарқ кунад', 'new_password');
      const w = UX.weak(v.new_password, s.slug); if (w) return no(w, 'new_password');
      if (v.new_password !== v.new2) return no('Паролҳои нав якхела нестанд', 'new2');
      st.old = v.old_password; st.nw = v.new_password;
      if (has) pinStep(); else submit('');
    };
  };
  const pinStep = msg => {
    box.innerHTML = head('🔐', 'Рамзи амниятӣ', 'Барои тасдиқ рамзи 6-рақамаро ворид кунед', 1, total)
      + '<div class="swpin" id="swp"></div><div class="msg" id="swm" role="alert"></div>' + foot(true, true);
    const m = $('#swm'); if (msg) say(m, msg, true);
    $('#swBack').onclick = () => form(); $('#swForgot').onclick = () => say(m, FORGOT);
    const P = UX.pin($('#swp'), { label: 'Рамзи амниятӣ', onDone: v => { P.busy(true); submit(v, P); } }); P.focus();
  };
  async function submit(pin, P) {
    const btn = $('#swf button.btn'); if (btn) btn.disabled = true;
    try {
      await api('/api/school/password', 'PUT', { old_password: st.old, new_password: st.nw, pin: pin || undefined });
      st.old = st.nw = ''; P?.ok();
      swDone(box, 'Парол иваз шуд', 'Дар компютерҳо ва телефонҳои дигар бо пароли нав ворид шавед — сессияҳои кӯҳна баста шуданд.');
    } catch (err) {
      if (btn) btn.disabled = false;
      const m = $('#swm'), f = $('#swf');
      if (err.field === 'locked') return lock(m, err, d => { if (P && document.contains(P.el)) P.lock(d); if (f) [...f.elements].forEach(x => x.disabled = d); });
      if (err.field === 'pin') { P.error(); return say(m, leftMsg(err), true); }
      if (err.field === 'pin_required') return pinStep(err.message);
      if (err.field === 'password') { st.old = ''; return form(leftMsg(err), 'old_password'); }
      if (err.field === 'new_password') return form(err.message, 'new_password');
      say(m, err.message, true); if (P) P.error();
    }
  }
  form();
}

/* ---------- Хабарҳо ва маҷлисҳо (дар сайти мактаб) ---------- */
let newsAll = [], newsLim = 8;
async function loadNews() {
  const box = $('#nwl'); if (!box) return;
  try { newsAll = await api('/api/news'); } catch (err) { box.innerHTML = `<p class="empty">${esc(err.message)}</p>`; return; }
  const draw = () => {
    box.innerHTML = (newsAll.length ? newsAll.slice(0, newsLim).map(n => NEWS.card(n, { admin: true, short: true, today: todayStr() })).join('')
      : '<p class="empty">Ҳанӯз хабар нест. «+ Хабар ё маҷлис»-ро зер кунед — масалан, эълони маҷлиси волидайн.</p>')
      + (newsAll.length > newsLim ? `<button class="btn ghost more" id="nwMore">Боз нишон додан · ${newsAll.length - newsLim}</button>` : '');
    if ($('#nwMore')) $('#nwMore').onclick = () => { newsLim += 20; draw(); };
  };
  draw();
  $('#nwAdd').onclick = () => newsForm(null);
  box.onclick = async e => {
    const ed = e.target.closest('[data-ne]'), hd = e.target.closest('[data-nh]');
    if (ed) return newsForm(newsAll.find(n => n.id === +ed.dataset.ne));
    if (hd) {
      const n = newsAll.find(x => x.id === +hd.dataset.nh);
      if (!n.hidden && !await ask(`«${n.title}» аз сайт пинҳон карда шавад? Он нест намешавад — ҳар вақт боз нишон дода метавонед.`, 'Пинҳон кардан')) return;
      try { await api(`/api/news/${n.id}/${n.hidden ? 'show' : 'hide'}`, 'POST'); toast(n.hidden ? 'Хабар боз дар сайт намоён аст' : 'Хабар аз сайт пинҳон шуд'); loadNews(); } catch (err) { toast(err.message); }
    }
  };
}
function newsForm(n) {
  const k = n?.kind || 'news';
  openModal(`<h2 class="t">${n ? 'Тағйири хабар' : 'Хабар ё маҷлиси нав'}</h2><p class="cnt">Пас аз захира фавран дар сайти мактаб барои ҳама намоён мешавад.</p>
  <form id="nwf"><div class="pills tmode"><button type="button" class="pill ${k === 'news' ? 'on' : ''}" data-k="news">📰 Хабар</button><button type="button" class="pill ${k === 'meeting' ? 'on' : ''}" data-k="meeting">📅 Маҷлис</button></div>
   <input type="hidden" name="kind" value="${k}">
   ${fld('title', 'Сарлавҳа', n?.title || '', 'Масалан: Маҷлиси волидайни синфҳои 9')}
   <div data-meet class="${k === 'meeting' ? '' : 'hidden'}"><div class="row r2"><div class="field"><label>Санаи маҷлис</label><input type="date" name="event_date" value="${esc(n?.event_date || '')}" min="${todayStr().slice(0, 4) - 1}-01-01"></div>
     <div class="field"><label>Соат <span class="hint">(ихтиёрӣ)</span></label><input type="time" name="event_time" value="${esc(n?.event_time || '')}"></div></div>
    ${fld('place', 'Ҷой <span class="hint">(ихтиёрӣ)</span>', n?.place || '', 'Масалан: толори маҷлисҳо, ошёнаи 2')}</div>
   <div class="field"><label>Матн <span class="hint" data-bh>${k === 'meeting' ? '(ихтиёрӣ: рӯзнома, кӣ даъват шудааст)' : ''}</span></label><textarea name="body" style="min-height:150px" placeholder="Матни хабар. Суроғаҳои сайт (https://…) худкор пайванд мешаванд.">${esc(n?.body || '')}</textarea></div>
   <button class="btn full">${n ? 'Захира кардан' : 'Нашр кардан'}</button><div class="msg" id="nwm"></div></form>`);
  const f = $('#nwf');
  f.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
    f.querySelectorAll('[data-k]').forEach(z => z.classList.toggle('on', z === b)); f.elements.kind.value = b.dataset.k;
    f.querySelector('[data-meet]').classList.toggle('hidden', b.dataset.k !== 'meeting');
    f.querySelector('[data-bh]').textContent = b.dataset.k === 'meeting' ? '(ихтиёрӣ: рӯзнома, кӣ даъват шудааст)' : '';
  });
  f.onsubmit = async e => { e.preventDefault();
    try { await api(n ? `/api/news/${n.id}` : '/api/news', n ? 'PUT' : 'POST', fd(f)); closeModal(); toast(n ? 'Хабар захира шуд ✓' : 'Хабар дар сайти мактаб нашр шуд ✓'); loadNews(); }
    catch (err) { say($('#nwm'), err.message, true); } };
}
