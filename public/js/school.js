// Сайти оммавии мактаб: /s/<логин> — маълумоти мактаб, маҷлисҳои наздик ва хабарҳо (бе логин)
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = encodeURIComponent(location.pathname.split('/').filter(Boolean).pop() || '');
const $id = id => document.getElementById(id);

fetch('/api/public/school/' + slug).then(r => r.ok ? r.json() : Promise.reject()).then(s => {
  document.title = s.name; $id('n').textContent = s.name; $id('c').textContent = s.city || '';
  const row = (k, v) => v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : '';
  $id('m').innerHTML = `<div class="kpis"><div class="kpi main"><b>${new Date(s.created_at).getFullYear()}</b><span>дар АРХИВ аз соли</span></div>
   ${s.city ? `<div class="kpi"><b style="font-size:24px">${esc(s.city)}</b><span>шаҳр / ноҳия</span></div>` : ''}</div>
  <div id="upc"></div>
  <div class="panel"><h3>📰 Хабарҳо</h3><div class="nwl" id="feed"><div class="m-loading"><span></span></div></div><div style="text-align:center"><button class="btn ghost hidden" id="older">Хабарҳои пештара</button></div></div>
  ${s.about ? `<div class="panel"><h3>Дар бораи мактаб</h3><p style="white-space:pre-wrap;line-height:1.7;margin:0;color:#d5dff0">${esc(s.about)}</p></div>` : ''}
  <div class="panel"><h3>Тамос</h3><dl style="margin:0">${row('Директор', s.director_name)}${row('Суроға', s.address)}${row('Телефон', s.phone)}${row('Почтаи электронӣ', s.email)}</dl></div>`;
  fx.stagger('#m .kpi, #m .panel'); fx.countUp($id('m'));
  loadNews();
}).catch(() => { $id('n').textContent = 'Мактаб ёфт нашуд'; });

let last = null;
async function loadNews(more) {
  let d;
  try { const r = await fetch(`/api/public/school/${slug}/news${more ? '?before=' + last : ''}`); if (!r.ok) throw 0; d = await r.json(); }
  catch { $id('feed').innerHTML = '<p class="empty">Хабарҳо бор нашуданд. Саҳифаро нав кунед.</p>'; return; }
  if (!more) {
    $id('upc').innerHTML = d.upcoming.length ? `<div class="panel upc"><h3>📅 Маҷлисҳои наздик</h3><div class="nwl">${d.upcoming.map(n => NEWS.card(n, { today: d.today })).join('')}</div></div>` : '';
    $id('feed').innerHTML = '';
  }
  $id('feed').insertAdjacentHTML('beforeend', d.items.map(n => NEWS.card(n, { today: d.today })).join(''));
  if (!more && !d.items.length) $id('feed').innerHTML = `<p class="empty">${d.upcoming.length ? 'Хабари дигар ҳоло нест.' : 'Ҳоло хабар нест.'}</p>`;
  if (d.items.length) last = d.items[d.items.length - 1].id;
  $id('older').classList.toggle('hidden', !d.more);
  $id('older').onclick = () => loadNews(true);
  fx.stagger('#m .nw');
}
