// Панели маориф — 4. Ҳисобот: файлҳои Excel.
(() => {
  'use strict';
  const { $, $$, esc, lab, qs, NODL, S, cache, api, download, toast, banner, areaSelects, bindArea } = MAORIF._;

  /* ---------- 4. Ҳисобот ---------- */
  async function vReports() {
    const v = cache.rv ??= { year: S.me.year, region: '', district: '', school: '' };
    if (cache.rf) { Object.assign(v, cache.rf); cache.rf = null; }
    let schools = [];
    if (v.district || S.me.level === 'district') schools = (await api('/api/m/schools')).filter(x => x.status !== 'blocked' && (S.me.level === 'district' || x.city === v.district));
    const years = []; for (let y = S.me.year; y >= S.me.year - 12; y--) years.push(y);
    const R = [
      ['schools', '🏫', 'Ҳисоботи мактабҳо', 'Ҳар мактаб дар як сатр: хонандагони ҳозира, қабул, хатм (донишгоҳ / коллеҷ), интиқол.', 'Вилоят · Ноҳия · Мактаб · Директор · Хонандагон · Қабул · Хатм · Донишгоҳ · Коллеҷ · Интиқол'],
      ['students', '👥', 'Рӯйхати хонандагони ҳозира', 'Ҳамаи хонандагоне, ки ҳозир мехонанд, бо синф, мактаб, суроға ва волидайн.', 'Ном · Таваллуд · Синф · Мактаб · Суроға · Волидайн'],
      ['graduates', '🎓', 'Хатмкунандагон ва дохилшавӣ', 'Синфи 11 ва синфи 9: ки ба кадом донишгоҳ, коллеҷ ё ҷойи дигар рафт; варақи дуюм — ҷамъбаст аз рӯи муассиса.', 'Синф · Ном · Мактаб · Ба куҷо · Муассиса · Ихтисос'],
      ['transfers', '⇄', 'Интиқолҳо байни мактабҳо', 'Кӣ, кай, аз кадом синф, аз кадом мактаб ба кадом мактаб ва барои чӣ гузашт.', 'Ном · Аз мактаб · Ба мактаб · Сана · Синф · Сабаб']];
    $('#mMain').innerHTML = `${banner('Ҳисобот', 'Файлҳои Excel барои ' + esc(S.me.scope_label))}
      <div class="panel"><h3>Филтр</h3><div class="bar" id="rbar" style="margin:0">
        <select id="ry">${years.map(y => `<option value="${y}" ${+v.year === y ? 'selected' : ''}>Соли таҳсил ${lab(y)}</option>`).join('')}</select>
        ${areaSelects(v, { extra: schools.length ? `<select id="rs"><option value="">Ҳамаи мактабҳо</option>${schools.map(x => `<option value="${x.id}" ${+v.school === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : '' })}</div>
        <p class="m-lock" style="margin-bottom:0">🔒 Ҳар боргирӣ бо номи шумо дар журнал сабт мешавад. Файлҳо маълумоти шахсии кӯдаконро доранд — онҳоро бехатар нигоҳ доред.</p></div>
      <div class="rgrid">${R.map(([k, ic, t, d, cols]) => `<div class="rcard"><span class="ric">${ic}</span><h3>${t}</h3><p>${d}</p><small>${cols}</small>${k === 'graduates' ? `<select id="rgc"><option value="">Синфи 9 ва 11</option><option value="11" ${v.grad_class === '11' ? 'selected' : ''}>Танҳо синфи 11</option><option value="9" ${v.grad_class === '9' ? 'selected' : ''}>Танҳо синфи 9</option></select>` : ''}
        ${NODL() ? '<span class="b b-wait">Боргирӣ дар версияи пурра кор мекунад</span>' : `<a class="btn" data-k="${k}" href="#" download>⬇ Боргирӣ (.xlsx)</a>`}</div>`).join('')}</div>`;
    const href = k => `/api/m/export/${k}?` + qs({ year: v.year, region: v.region, district: v.district, school: v.school, grad_class: k === 'graduates' ? (v.grad_class || '') : '' });
    const upd = () => $$('.rcard a[data-k]').forEach(a => a.href = href(a.dataset.k));
    upd();
    $('#ry').onchange = e => { v.year = +e.target.value; upd(); };
    if ($('#rs')) $('#rs').onchange = e => { v.school = e.target.value; upd(); };
    if ($('#rgc')) $('#rgc').onchange = e => { v.grad_class = e.target.value; upd(); };
    bindArea($('#rbar'), v, vReports);
    $$('.rcard a[data-k]').forEach(a => a.onclick = e => { e.preventDefault(); toast('Файл омода мешавад…'); download(a.href, 'report.xlsx'); });
  }

  MAORIF._.views.reports = vReports;
})();
