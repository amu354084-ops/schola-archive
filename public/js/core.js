// АРХИВ (барномаи мактаб) — ёрдамчиҳои умумӣ: $, esc, api(), download(), тиреза, паёмча, рӯйхатҳои синф ва ҷойи дохилшавӣ.
// Тартиби пайвастшавӣ дар index.html: geo, logo, fx, news, sheet, chat, core, auth, students, grads, transfers, stats, schools, myschool, app.
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LETTERS = ['А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ж', 'З'];
const DEST = { university: 'Донишгоҳ', college: 'Коллеҷ', other: 'Дигар' };
const UNI = ['Донишгоҳи миллии Тоҷикистон', 'Донишгоҳи техникии Тоҷикистон ба номи акад. М. Осимӣ', 'Донишгоҳи давлатии тиббии Тоҷикистон ба номи Абӯалӣ ибни Сино', 'Донишгоҳи давлатии Хуҷанд ба номи акад. Б. Ғафуров',
  'Донишгоҳи омӯзгории Тоҷикистон ба номи Садриддин Айнӣ', 'Донишгоҳи славянии Россия ва Тоҷикистон', 'Донишгоҳи давлатии молия ва иқтисоди Тоҷикистон', 'Донишгоҳи байналмилалии сайёҳӣ ва соҳибкории Тоҷикистон',
  'Донишгоҳи давлатии Бохтар ба номи Носири Хусрав', 'Донишгоҳи давлатии Кӯлоб ба номи Абӯабдуллоҳи Рӯдакӣ', 'Донишгоҳи давлатии ҳуқуқ, бизнес ва сиёсати Тоҷикистон'];
const COL = ['Литсейи касбӣ', 'Коллеҷи тиббӣ', 'Коллеҷи омӯзгорӣ', 'Коллеҷи технологӣ', 'Коллеҷи иқтисодӣ', 'Коллеҷи ҳунар', 'Коллеҷи кишоварзӣ', 'Коллеҷи ҳуқуқ', 'Коллеҷи санъат', 'Коллеҷи компютерӣ'];
const OTH = ['Хизмати ҳарбӣ', 'Ба кор рафтааст', 'Таҳсил дар хориҷа', 'Аз кишвар баромад'];
const DLIST = { university: UNI, college: COL, other: OTH };
const cityOptions = list => GEO.filter(r => list.some(x => x.region === r.key)).map(r => `<optgroup label="${esc(r.name)}">${[...new Set(list.filter(x => x.region === r.key).map(x => x.city))].sort((a, b) => a.localeCompare(b)).map(c => `<option>${esc(c)}</option>`).join('')}</optgroup>`).join('')
  + (list.some(x => !x.region && x.city) ? `<optgroup label="Дигар">${[...new Set(list.filter(x => !x.region && x.city).map(x => x.city))].map(c => `<option>${esc(c)}</option>`).join('')}</optgroup>` : '');
const fullAddr = s => [s.address_street, s.address_district, s.address_region ? GEO.find(r => r.key === s.address_region)?.name : ''].filter(Boolean).join(', ');
const regionName = k => GEO.find(r => r.key === k)?.name || '';
const acYear = () => { if (me?.year) return me.year; const d = new Date(); return d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1; };
const todayStr = () => me?.today || new Date().toLocaleDateString('sv-SE');
const gradeNow = r => Math.max(r.class_num, r.class_num + acYear() - r.admitted_year);
const fmt = d => new Date(d).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });

// Ҳангоми сабт тугмаҳо муваққатан баста мешаванд (ду бор пахш кардан ду сабт намесозад);
// агар сервер дер ҷавоб диҳад (хостинги ройгон пас аз хоб), хатти тиллоӣ дар боло ва паём нишон дода мешавад.
let inflight = 0, busyT, slowT;
document.body.insertAdjacentHTML('beforeend', '<div id="busybar"></div>');
document.addEventListener('submit', e => { if (inflight && !e.target.closest('[data-free]')) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
function busy(on) {
  clearTimeout(busyT); clearTimeout(slowT);
  if (on) { busyT = setTimeout(() => document.body.classList.add('busy'), 350); slowT = setTimeout(() => toast('Сервер оғоз мешавад… лутфан чанд сония сабр кунед'), 6000); }
  else document.body.classList.remove('busy');
}
let reqN = 0;
// quiet=true — дархости хурди пасзаминагӣ (масалан «менависад…»): тугмаҳо баста намешаванд, хатти боркунӣ нест
async function api(url, method = 'GET', body, quiet) {
  const mut = method !== 'GET' && !quiet; if (mut) { inflight++; document.body.classList.add('saving'); }
  if (!quiet) { reqN++; busy(true); }
  let r;
  try { r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw new Error('Пайваст ба сервер нест. Интернетро санҷед ва боз кӯшиш кунед.'); }
  finally { if (mut && !--inflight) document.body.classList.remove('saving'); if (!quiet && !--reqN) busy(false); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && /\/api\/me$/.test(url) && me) { me = null; window.CHAT?.stop(); closeModal(); show('landing'); toast('Сессия ба охир расид — лутфан дубора ворид шавед'); }
  if (r.status === 401 && !/\/api\/(login|register|me)$/.test(url)) { me = null; window.CHAT?.stop(); closeModal(); show('landing'); toast('Сессия ба охир расид — лутфан дубора ворид шавед'); }
  if (r.status === 403 && d.pending && me) { me = null; boot(); }
  if (!r.ok) { const e = new Error(d.error || (r.status >= 500 ? 'Хатогии сервер. Каме баъд боз кӯшиш кунед.' : 'Хатогӣ')); e.dup = !!d.duplicate; e.status = r.status; e.field = d.field; e.left = d.left; e.retry = d.retry; throw e; }
  return d;
}
// Боргирии файл бо санҷиши хато (агар сессия тамом шуда бошад ё сервер хато диҳад, паём нишон дода мешавад, на файли вайрон)
async function download(url, fallback) {
  reqN++; busy(true);
  try {
    let r; try { r = await fetch(url); } catch { throw new Error('Пайваст ба сервер нест. Интернетро санҷед.'); }
    if (!r.ok) { const d = await r.json().catch(() => ({})); if (r.status === 401) { me = null; show('landing'); } throw new Error(d.error || 'Файл омода нашуд'); }
    const cd = r.headers.get('Content-Disposition') || '', m = /filename\*=UTF-8''([^;]+)/i.exec(cd) || /filename="([^"]+)"/i.exec(cd);
    if (await UX.save(await r.blob(), m ? decodeURIComponent(m[1]) : fallback)) toast('Файл боргирӣ шуд ✓');
  } catch (err) { toast(err.message); }
  finally { if (!--reqN) busy(false); }
}
const letterOpts = sel => `<option value="">—</option>` + LETTERS.map(l => `<option ${l === sel ? 'selected' : ''}>${l}</option>`).join('');
const classOpts = sel => Array.from({ length: 11 }, (_, i) => `<option value="${i + 1}" ${i + 1 === +sel ? 'selected' : ''}>${i + 1}</option>`).join('');
const show = id => { ['landing', 'authView', 'waitView', 'app'].forEach(v => $('#' + v).classList.toggle('hidden', v !== id)); document.body.classList.toggle('land', id !== 'app'); };
// cls: синфи иловагии равзана (масалан 'sheet' — равзанаи калон барои шаклҳои дароз)
function openModal(html, cls = '') {
  $('#mbody').innerHTML = html; $('#mbody').parentElement.className = 'box' + (cls ? ' ' + cls : '');
  $('#modal').classList.remove('hidden'); $('#modal').scrollTop = 0;
  setTimeout(() => { modalSnap = formState(); }, 0);   // пас аз пуркунии худкори шакл (масалан, рӯйхати ноҳияҳо)
}
function closeModal() { $('#modal').classList.add('hidden'); $('#mbody').innerHTML = ''; $('#mbody').parentElement.className = 'box'; modalSnap = null; }
// Ҳолати шакли равзана — то бидонем, ки корбар чизе навиштааст ё не
let modalSnap = null;
const formState = () => { const f = $('#mbody form'); if (!f) return null;
  return JSON.stringify([[...new FormData(f)].map(([k, v]) => [k, typeof v === 'string' ? v : v.name + ':' + v.size]),
    [...f.querySelectorAll('input[type=file]')].map(i => i.value), [...f.querySelectorAll('[data-track]')].map(e => e.innerHTML)]); };
const modalDirty = () => !$('#modal').classList.contains('hidden') && modalSnap !== null && formState() !== modalSnap;
// Пӯшидан аз ҷониби корбар (×, Esc, берун аз равзана): агар шакл пур шуда бошад — аввал мепурсем
async function tryCloseModal() {
  if ($('#modal').dataset.lock) return;
  if (modalDirty() && !await ask('Маълумоти навиштаи шумо захира нашудааст. Агар бароед, он нест мешавад.', 'Баромадан бе захира', 'Идомаи пуркунӣ')) return;
  closeModal();
}
window.addEventListener('beforeunload', e => { if (modalDirty()) { e.preventDefault(); e.returnValue = ''; } });
// Тасдиқ дар равзанаи худи сайт (на confirm-и браузер: баъзе браузерҳои дарунсохт онро нишон намедиҳанд ва тугма «кор намекунад»).
// Болои равзанаи кушода мебарояд ва онро вайрон намекунад. → true (тасдиқ) ё false (× ё берун аз равзана)
function ask(text, btn = 'Ҳа, давом додан', no = '') {
  return new Promise(done => {
    const m = document.createElement('div'); m.className = 'modal ask';
    m.innerHTML = `<div class="box"><button class="x" type="button">×</button><p class="cnt">${esc(text)}</p>${no
      ? `<div class="askb"><button class="btn ghost" type="button" data-no>${esc(no)}</button><button class="btn red" type="button" data-ok>${esc(btn)}</button></div>`
      : `<button class="btn full" type="button" data-ok>${esc(btn)}</button>`}</div>`;
    const end = v => { m.remove(); done(v); };
    m.onclick = e => { if (e.target.closest('[data-ok]')) end(true); else if (e.target === m || e.target.closest('.x, [data-no]')) end(false); };
    document.body.appendChild(m);
  });
}
function say(el, text, err) { el.textContent = text; el.classList.toggle('err', !!err); }
const fd = form => Object.fromEntries(new FormData(form));
const banner = (t, sub, act = '') => `<div class="banner"><div><h1>${t}</h1><p>${sub}</p></div><div class="bacts">${act}</div></div>`;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600); }
const sInit = n => { const m = /№\s*(\d+)/.exec(n || ''); return m ? m[1] : ((n || '').match(/\p{L}/u) || ['М'])[0]; };
new MutationObserver(() => { cancelAnimationFrame(window.__raf); window.__raf = requestAnimationFrame(() => { fx.countUp($('#main')); fx.stagger('#main .kpi, #main .panel, #main .pill, #main .scard, #main .card, #main .banner'); }); }).observe(document.querySelector('#main'), { childList: true, subtree: true });

// Ҳолати умумии барнома: бахши кушода, мактаби воридшуда ва филтрҳои рӯйхат
let tab = 'students', me = null, filt = { q: '', status: '', cls: '', letter: '' };
