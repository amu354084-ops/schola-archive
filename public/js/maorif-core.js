/* АРХИВ — Панели мақомоти маориф (вазорат → раёсати вилоят → шӯъбаи шаҳр/ноҳия).
   Танҳо дидан. Ҳар нигоҳ, ҷустуҷӯ ва боргирӣ дар сервер ба журнал сабт мешавад.
   Файлҳо: maorif-core.js (асос: даромад, сарлавҳа, парол, ҳисоб) → maorif-overview, -schools, -search, -reports, -staff, -audit → maorif-start.js */
window.MAORIF = (() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LEVEL = { ministry: 'Вазорат', region: 'Раёсати маорифи вилоят', district: 'Шӯъбаи маорифи шаҳр/ноҳия' };
  const DEST = { university: 'Донишгоҳ', college: 'Коллеҷ', other: 'Дигар' };
  const SST = { pending: ['Дар интизори тасдиқ', 'b-wait'], approved: ['Фаъол', 'b-grad'], blocked: ['Баста', 'b-out'] };
  const ACT = {
    login: ['🔑', 'Ворид шуд'], login_failed: ['⚠', 'Кӯшиши нодурусти даромад'], change_password: ['🔒', 'Пароли худро иваз кард'],
    view_school: ['🏫', 'Мактабро кушод'], list_students: ['📋', 'Рӯйхати хонандагонро дид'], view_student: ['👤', 'Корти хонандаро кушод'],
    search: ['🔍', 'Ҷустуҷӯ кард'], export: ['⬇', 'Excel боргирӣ кард'], approve_school: ['✓', 'Мактабро тасдиқ кард'],
    block_school: ['⛔', 'Мактабро баст'], unblock_school: ['↺', 'Мактабро аз нав фаъол кард'], reset_school_password: ['🔑', 'Пароли мактабро нав кард'],
    create_official: ['＋', 'Ҳисоби корманд сохт'], activate_official: ['↺', 'Ҳисоби кормандро фаъол кард'], deactivate_official: ['⛔', 'Ҳисоби кормандро баст'],
    reset_official_password: ['🔑', 'Пароли кормандро нав кард'], edit_school: ['✎', 'Номи мактабро ислоҳ кард'],
    bulk_officials: ['＋', 'Ҳисобҳо барои ҳамаи минтақаҳо сохт'], update_profile: ['✎', 'Маълумоти худро иваз кард']
  };
  const regionName = k => (typeof GEO !== 'undefined' && GEO.find(r => r.key === k)?.name) || '';
  const regionShort = k => regionName(k).replace(/^(Вилояти|Шаҳри) /, '').replace('Мухтори Кӯҳистони Бадахшон', 'ВМКБ');
  const lab = y => `${y}–${y + 1}`;
  const pc = (n, t) => t ? Math.round(n / t * 100) + '%' : '—';
  const fmt = d => new Date(d).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
  const fmtD = d => new Date(d).toLocaleDateString('ru-RU');
  const sInit = n => { const m = /№\s*(\d+)/.exec(n || ''); return m ? m[1] : ((n || '').match(/\p{L}/u) || ['М'])[0]; };
  const cl = (n, l) => `${n}${l ? '-' + l : ''}`;
  const qs = o => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v != null)).toString();
  const dob = s => [s.birth_day, s.birth_month, s.birth_year].some(Boolean) ? `${s.birth_day || '?'}.${s.birth_month || '?'}.${s.birth_year || '?'}` : '';
  const NODL = () => !!window.NO_DL;   // боргирӣ ҳамеша фаъол аст (байрақ танҳо барои ҳолатҳои махсус)

  // ҳолати умумии панел (дар ҳамаи файлҳои maorif-*.js якхела): корманд, бахши кушода, филтр
  const S = { me: null, tab: 'overview', F: { year: null, region: '', district: '', school: '' }, obs: null };
  const cache = {};
  const views = {};   // бахшҳо (maorif-overview.js ва ғ.) худро ин ҷо сабт мекунанд

  // Хатти тиллоӣ дар боло, вақте ки сервер дер ҷавоб медиҳад; ҳангоми сабт тугмаҳо ду бор пахш намешаванд
  let reqN = 0, busyT, slowT, inflight = 0;
  const busy = on => { clearTimeout(busyT); clearTimeout(slowT);
    if (!document.getElementById('busybar')) document.body.insertAdjacentHTML('beforeend', '<div id="busybar"></div>');
    if (on) { busyT = setTimeout(() => document.body.classList.add('busy'), 350); slowT = setTimeout(() => toast('Сервер оғоз мешавад… лутфан чанд сония сабр кунед'), 6000); }
    else document.body.classList.remove('busy'); };
  document.addEventListener('submit', e => { if (inflight && e.target.closest('#mroot')) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  async function api(url, method = 'GET', body) {
    const mut = method !== 'GET'; if (mut) { inflight++; document.body.classList.add('saving'); }
    reqN++; busy(true); let r;
    try { r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }); }
    catch { throw new Error('Пайваст ба сервер нест. Интернетро санҷед ва боз кӯшиш кунед.'); }
    finally { if (mut && !--inflight) document.body.classList.remove('saving'); if (!--reqN) busy(false); }
    const d = await r.json().catch(() => ({}));
    if (r.status === 401 && !url.endsWith('/login')) { S.me = null; renderLogin(); throw new Error(d.error || 'Лутфан ворид шавед'); }
    if (r.status === 403 && d.must_change_pw) { pwModal(true); throw new Error(d.error); }
    if (!r.ok) { const e = new Error(d.error || (r.status >= 500 ? 'Хатогии сервер. Каме баъд боз кӯшиш кунед.' : 'Хатогӣ')); e.status = r.status; e.field = d.field; e.left = d.left; e.retry = d.retry; throw e; }
    return d;
  }

  async function download(url, fallback) {
    reqN++; busy(true);
    try {
      let r; try { r = await fetch(url); } catch { throw new Error('Пайваст ба сервер нест. Интернетро санҷед.'); }
      if (!r.ok) { const d = await r.json().catch(() => ({})); if (r.status === 401) { S.me = null; renderLogin(); } throw new Error(d.error || 'Файл омода нашуд'); }
      const cd = r.headers.get('Content-Disposition') || '', m = /filename\*=UTF-8''([^;]+)/i.exec(cd) || /filename="([^"]+)"/i.exec(cd);
      if (await UX.save(await r.blob(), m ? decodeURIComponent(m[1]) : fallback)) toast('Файл боргирӣ шуд ✓');
    } catch (err) { toast(err.message); }
    finally { if (!--reqN) busy(false); }
  }

  /* ---------- Скелет ---------- */
  function mount() {
    const root = $('#mroot');
    root.innerHTML = `
    <section class="hero hidden" id="mLogin">
      <div class="logo"></div>
      <h1>АРХИВ</h1>
      <div class="sub">ПАНЕЛИ МАҚОМОТИ МАОРИФ</div>
      <div class="orn"><i></i></div>
      <div class="authbox">
        <h2>Ворид шудан</h2>
        <form id="mLoginForm" novalidate>
          <div class="field"><label>Логин</label><input name="login" autocomplete="username" autocapitalize="none" spellcheck="false"></div>
          <div class="field"><label>Парол</label><div class="pwrap"><input name="password" type="password" autocomplete="current-password"><button type="button" class="eye" aria-label="Паролро нишон додан">👁</button></div></div>
          <button class="btn full">Ворид шудан</button>
        </form>
        <div class="msg" id="mLoginMsg"></div>
        <p class="m-note">Ҳисобро вазорат ё раёсати маорифи вилоят медиҳад. Агар паролро фаромӯш кунед, ба ҳамон ҷо муроҷиат кунед — онҳо пароли нав медиҳанд. Ҳар амал дар журнал сабт мешавад.</p>
      </div>
      <a class="mlink" href="/" id="mBack">← Саҳифаи мактабҳо</a>
      <a class="privl" href="#" data-privacy>🔒 Махфият ва ҳифзи маълумот</a>
    </section>
    <div id="mApp" class="hidden">
      <header class="top">
        <button type="button" class="brand mbrand" id="mAcc" title="Ҳисоби ман" aria-label="Ҳисоби ман"><span class="logo"></span><span>Панели маориф</span></button>
        <nav id="mTabs">
          <button data-t="overview">Шарҳи умумӣ</button>
          <button data-t="schools">Мактабҳо <span class="dot hidden" id="mPend"></span></button>
          <button data-t="search">Ҷустуҷӯи хонанда</button>
          <button data-t="reports">Ҳисобот</button>
          <button data-t="staff" class="m-staff">Кормандон</button>
          <button data-t="audit">Журнал</button>
        </nav>
        <button class="m-user" id="mUser" title="Ҳисоби ман"><b id="mUName"></b><small id="mUScope"></small></button>
        <button class="out" id="mOut">Баромадан</button>
      </header>
      <main id="mMain"></main>
    </div>
    <div class="maccbg" id="mAccBg"></div><aside class="macc" id="mAccP" aria-hidden="true"></aside>
    <div id="mToast" class="toast"></div>
    <div id="mModal" class="modal hidden"><div class="box"><button class="x" id="mX">×</button><div id="mBody"></div></div></div>`;
    if (typeof LOGO !== 'undefined') $$('.logo', root).forEach(e => e.innerHTML = LOGO);
    $('#mLoginForm').onsubmit = async e => {
      e.preventDefault();
      try { await api('/api/m/login', 'POST', Object.fromEntries(new FormData(e.target))); e.target.reset(); reset(); await boot(); }
      catch (err) { say($('#mLoginMsg'), err.message, true); }
    };
    $('#mBack').onclick = e => { if (window.MAORIF_BACK) { e.preventDefault(); stop(); window.MAORIF_BACK(); } };
    $('#mTabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) go(b.dataset.t); };
    $('#mOut').onclick = async () => { closeAcc(); await api('/api/m/logout', 'POST').catch(() => {}); S.me = null; reset(); renderLogin(); };
    $('#mUser').onclick = $('#mAcc').onclick = () => account();
    $('#mAccBg').onclick = closeAcc;
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#mAccP')?.classList.contains('on') && $('#mModal').classList.contains('hidden')) closeAcc(); });
    $('#mX').onclick = closeModal;
    $('#mModal').onclick = e => { if (e.target.id === 'mModal' && !$('#mModal').dataset.lock) closeModal(); };
    S.obs = new MutationObserver(() => { cancelAnimationFrame(S.obs.raf); S.obs.raf = requestAnimationFrame(() => {
      if (window.fx) { fx.countUp($('#mMain')); fx.stagger('#mMain .kpi, #mMain .panel, #mMain .scard, #mMain .banner, #mMain .rcard, #mMain .srow'); } }); });
    S.obs.observe($('#mMain'), { childList: true, subtree: true });
  }
  const reset = () => { S.tab = 'overview'; S.F = { year: null, region: '', district: '', school: '' }; Object.keys(cache).forEach(k => delete cache[k]); };
  const say = (el, t, err) => { el.textContent = t; el.classList.toggle('err', !!err); };
  function toast(t) { const e = $('#mToast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2800); }
  function openModal(html, lock) { $('#mBody').innerHTML = html; const m = $('#mModal'); m.classList.remove('hidden'); m.dataset.lock = lock ? '1' : ''; $('#mX').classList.toggle('hidden', !!lock); }
  function closeModal() { $('#mModal').classList.add('hidden'); $('#mBody').innerHTML = ''; }
  const banner = (t, sub, act = '') => `<div class="banner"><div><h1>${t}</h1><p>${sub}</p></div><div class="bacts">${act}</div></div>`;
  const loading = () => { $('#mMain').innerHTML = '<div class="m-loading"><span></span></div>'; };

  /* ---------- Бефаъолиятӣ: 30 дақиқа → баромади худкор (маълумот дар экрани бепарастор намемонад) ---------- */
  const idle = (() => {
    const LIMIT = () => window.M_IDLE_MS || 30 * 60e3, evs = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'];
    let last = 0, ping = 0, iv = null, warned = false;
    const act = () => { last = Date.now(); warned = false; };
    async function tick() {
      if (!S.me) return stop();
      const quiet = Date.now() - last;
      if (quiet >= LIMIT()) {
        stop(); await fetch('/api/m/logout', { method: 'POST' }).catch(() => {}); S.me = null; reset();
        return renderLogin('Барои бехатарӣ: пас аз 30 дақиқаи бефаъолиятӣ сессия худкор баста шуд. Аз нав ворид шавед.');
      }
      if (!warned && quiet >= LIMIT() - 60e3) { warned = true; toast('Сессия пас аз 1 дақиқа барои бехатарӣ баста мешавад — барои давом ягон амал кунед'); }
      if (last > ping && Date.now() - ping > 10 * 60e3) { ping = Date.now(); fetch('/api/m/me').catch(() => {}); }   // корманд фаъол аст — сессия дар сервер дароз мешавад
    }
    function start() { last = ping = Date.now(); warned = false; if (iv) return; evs.forEach(t => document.addEventListener(t, act, { passive: true, capture: true })); iv = setInterval(tick, Math.min(15e3, Math.max(500, LIMIT() / 6))); }
    function stop() { if (!iv) return; clearInterval(iv); iv = null; evs.forEach(t => document.removeEventListener(t, act, { capture: true })); }
    return { start, stop };
  })();
  function renderLogin(msg) {
    document.body.classList.add('land'); idle.stop();
    $('#mApp').classList.add('hidden'); $('#mLogin').classList.remove('hidden'); closeModal(); closeAcc();
    say($('#mLoginMsg'), msg || '', !!msg);
    let pre = ''; try { pre = sessionStorage.getItem('mlogin') || ''; sessionStorage.removeItem('mlogin'); } catch { }
    const lf = $('#mLoginForm [name=login]'); if (pre && lf && !lf.value) lf.value = pre;
    setTimeout(() => (pre ? $('#mLoginForm [name=password]') : lf)?.focus(), 50);
  }
  async function boot() {
    try { S.me = await api('/api/m/me'); } catch { return renderLogin(); }
    document.body.classList.remove('land');
    $('#mLogin').classList.add('hidden'); $('#mApp').classList.remove('hidden');
    $('#mUName').textContent = S.me.full_name;
    $('#mUScope').textContent = `${LEVEL[S.me.level]} · ${S.me.scope_label}`;
    $('.m-staff').classList.toggle('hidden', S.me.level === 'district');
    setPending(S.me.pending);
    if (S.me.level !== 'ministry') S.F.region = '';
    if (S.me.must_change_pw) return pwModal(true);
    idle.start(); go(S.tab);
  }
  function setPending(n) { const d = $('#mPend'); d.textContent = n; d.classList.toggle('hidden', !n); }

  function go(t) {
    S.tab = t; closeModal();
    $$('#mTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
    $(`#mTabs [data-t=${t}]`)?.scrollIntoView({ inline: 'center', block: 'nearest' });
    const m = $('#mMain'); m.classList.remove('in'); void m.offsetWidth; m.classList.add('in'); m.onclick = null;
    loading();
    Promise.resolve().then(() => views[t]()).catch(e => { $('#mMain').innerHTML = `<p class="empty">${esc(e.message)}</p>`; });
    window.scrollTo({ top: 0 });
  }

  /* ---------- Парол ---------- */
  function pwModal(forced) {
    openModal(`<h2 class="t">${forced ? 'Пароли худро иваз кунед' : 'Иваз кардани парол'}</h2>
      <p class="cnt">${forced ? 'Шумо бо пароли муваққатӣ ворид шудед. Барои бехатарӣ пароли нави худро гузоред — онро танҳо шумо медонед.' : 'Парол бояд ақаллан 8 аломат бошад.'}</p>
      <form id="mPw"><div class="field"><label>Пароли ҳозира</label><div class="pwrap"><input type="password" name="old_password" autocomplete="current-password"><button type="button" class="eye" aria-label="Паролро нишон додан">👁</button></div></div>
      <div class="row r2"><div class="field"><label>Пароли нав <span class="hint">(≥ 8 аломат)</span></label><div class="pwrap"><input type="password" name="new_password" autocomplete="new-password"><button type="button" class="eye" aria-label="Паролро нишон додан">👁</button></div></div>
      <div class="field"><label>Такрори пароли нав</label><div class="pwrap"><input type="password" name="new2" autocomplete="new-password"><button type="button" class="eye" aria-label="Паролро нишон додан">👁</button></div></div></div>
      <button class="btn full">Захира кардан</button><div class="msg" id="mPwMsg"></div></form>
      ${forced ? '<button class="back" id="mPwOut" style="margin-top:12px">Баромадан</button>' : ''}`, forced);
    $('#mPw').onsubmit = async e => {
      e.preventDefault(); const v = Object.fromEntries(new FormData(e.target));
      if (v.new_password !== v.new2) return say($('#mPwMsg'), 'Паролҳои нав якхела нестанд', true);
      try {
        await api('/api/m/password', 'PUT', { old_password: v.old_password, new_password: v.new_password }); toast('Парол иваз шуд ✓');
        closeModal(); if (forced) boot();
      }
      catch (err) { say($('#mPwMsg'), err.message, true); }
    };
    if (forced) $('#mPwOut').onclick = () => $('#mOut').click();
  }

  /* ---------- Ҳисоби ман: нишонаи болои чап ё номи корманд ---------- */
  const initials = n => (String(n || '').match(/\p{L}+/gu) || ['?']).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const pwF = (n, l, ac) => `<div class="field"><label>${l}</label><div class="pwrap"><input type="password" name="${n}" autocomplete="${ac}"><button type="button" class="eye" aria-label="Нишон додан">👁</button></div></div>`;
  function openAcc() { const p = $('#mAccP'); p.classList.add('on'); p.setAttribute('aria-hidden', 'false'); $('#mAccBg').classList.add('on'); }
  function closeAcc() { const p = $('#mAccP'); if (!p) return; p.classList.remove('on'); p.setAttribute('aria-hidden', 'true'); $('#mAccBg')?.classList.remove('on'); }
  async function account(open = 'none') {
    const p = $('#mAccP'); if (!p.classList.contains('on')) { p.innerHTML = '<div class="m-loading"><span></span></div>'; openAcc(); }
    let a; try { a = await api('/api/m/account'); } catch (err) { p.innerHTML = `<p class="empty">${esc(err.message)}</p>`; return; }
    p.innerHTML = `<header class="macch"><b>Ҳисоби ман</b><button type="button" class="chpx" id="mAccX" aria-label="Пӯшидан">✕</button></header>
      <div class="maccb">
        <div class="macca"><span class="maccav">${esc(initials(a.full_name))}</span><h3>${esc(a.full_name)}</h3>${a.position ? `<p>${esc(a.position)}</p>` : ''}
          <span class="maccsc">${esc(a.level_name)} · ${esc(a.scope_label)}</span></div>
        <dl class="maccd"><div><span class="chpi">👤</span><span><dt>Логин</dt><dd><code>${esc(a.login)}</code></dd></span></div>
          <div><span class="chpi">📞</span><span><dt>Телефон</dt><dd>${esc(a.phone || '—')}</dd></span></div>
          <div><span class="chpi">🗓</span><span><dt>Ҳисоб сохта шуд</dt><dd>${fmtD(a.created_at)}${a.created_by_name ? ' · ' + esc(a.created_by_name) : ''}</dd></span></div></dl>
        <h4 class="macct">Охирин даромадҳо</h4>
        <div class="macclog">${a.logins.length ? a.logins.map((l, i) => `<div><span class="${i ? '' : 'now'}"></span><b>${fmt(l.at)}</b><small>${i ? '' : 'ҳозира · '}${esc(l.ip || '')}</small></div>`).join('') : '<p class="cnt">—</p>'}</div>
        <details class="maccx" ${open === 'edit' ? 'open' : ''}><summary>✎ Таҳрири маълумот</summary><form id="mAccF" novalidate>
          <div class="field"><label>Ному насаб</label><input name="full_name" value="${esc(a.full_name)}" maxlength="120"></div>
          <div class="field"><label>Вазифа <span class="hint">(ихтиёрӣ)</span></label><input name="position" value="${esc(a.position || '')}" maxlength="120" placeholder="Масалан: Мудири шӯъба"></div>
          <div class="field"><label>Телефон <span class="hint">(ихтиёрӣ)</span></label><input name="phone" value="${esc(a.phone || '')}" inputmode="tel" maxlength="26" placeholder="+992 90 123 45 67"></div>
          <button class="btn full">Захира кардан</button><div class="msg" id="mAccM"></div></form></details>
        <details class="maccx" ${open === 'pw' ? 'open' : ''}><summary>🔑 Иваз кардани парол</summary><form id="mAccPw" novalidate>
          ${pwF('old_password', 'Пароли ҳозира', 'current-password')}${pwF('new_password', 'Пароли нав <span class="hint">(≥ 8 аломат)</span>', 'new-password')}${pwF('new2', 'Такрори пароли нав', 'new-password')}
          <button class="btn full">Иваз кардани парол</button><div class="msg" id="mAccPm"></div></form></details>
      </div>
      <div class="maccf"><button type="button" class="btn red full" id="mAccOut">⎋ Баромадан аз ҳисоб</button></div>`;
    $('#mAccX').onclick = closeAcc;
    $('#mAccOut').onclick = () => $('#mOut').click();
    $('#mAccF').onsubmit = async e => {
      e.preventDefault(); const v = Object.fromEntries(new FormData(e.target));
      if (!v.full_name.trim()) return say($('#mAccM'), 'Ному насабро нависед', true);
      try { await api('/api/m/account', 'PUT', v); S.me.full_name = v.full_name.trim(); $('#mUName').textContent = S.me.full_name; toast('Маълумот захира шуд ✓'); account(); }
      catch (err) { say($('#mAccM'), err.message, true); }
    };
    $('#mAccPw').onsubmit = async e => {
      e.preventDefault(); const v = Object.fromEntries(new FormData(e.target));
      if ((v.new_password || '').length < 8) return say($('#mAccPm'), 'Пароли нав бояд ақаллан 8 аломат бошад', true);
      if (v.new_password !== v.new2) return say($('#mAccPm'), 'Паролҳои нав якхела нестанд', true);
      try { await api('/api/m/password', 'PUT', { old_password: v.old_password, new_password: v.new_password }); e.target.reset(); toast('Парол иваз шуд ✓'); say($('#mAccPm'), 'Парол иваз шуд ✓'); }
      catch (err) { say($('#mAccPm'), err.message, true); }
    };
  }

  /* ---------- Интихоби минтақа (бо назардошти сатҳи корманд) ---------- */
  function areaSelects(v, opts = {}) {
    const showR = S.me.level === 'ministry', showD = S.me.level !== 'district';
    const reg = S.me.level === 'ministry' ? v.region : S.me.region;
    const dists = (GEO.find(r => r.key === reg)?.districts) || [];
    return `${showR ? `<select data-a="region"><option value="">Ҳамаи вилоятҳо</option>${GEO.map(r => `<option value="${r.key}" ${v.region === r.key ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select>` : ''}
      ${showD ? `<select data-a="district" ${reg ? '' : 'disabled'}><option value="">${reg ? 'Ҳамаи шаҳру ноҳияҳо' : '— аввал вилоят —'}</option>${dists.map(d => `<option ${v.district === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select>` : ''}
      ${opts.extra || ''}`;
  }
  function bindArea(box, v, onChange) {
    box.querySelectorAll('[data-a]').forEach(s => s.onchange = () => {
      if (s.dataset.a === 'region') { v.region = s.value; v.district = ''; }
      else v.district = s.value;
      v.school = ''; onChange();
    });
  }

  let started = false;
  function start() { if (!started) { mount(); started = true; } $('#mroot').classList.remove('hidden'); boot(); }
  function stop() { $('#mroot').classList.add('hidden'); }
  return { start, stop, _: { account, closeAcc, $, $$, esc, LEVEL, DEST, SST, ACT, regionName, regionShort, lab, pc, fmt, fmtD, sInit, cl, qs, dob, NODL, S, cache, api, download, reset, say, toast, openModal, closeModal, banner, loading, renderLogin, boot, setPending, go, pwModal, areaSelects, bindArea, views } };
})();
