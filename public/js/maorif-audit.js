// Панели маориф — 6. Журнал: ҳар амали кормандон.
(() => {
  'use strict';
  const { $, esc, LEVEL, ACT, regionName, fmt, qs, S, cache, api, toast, banner } = MAORIF._;
  const X = MAORIF._;   // бахшҳои дигар (масалан X.schoolPage) — ҳангоми зеркунӣ

  /* ---------- 6. Журнал ---------- */
  async function vAudit() {
    const v = cache.av ??= { action: '', official: '', from: '', to: '' };
    const offs = S.me.level === 'district' ? [] : await api('/api/m/officials');
    $('#mMain').innerHTML = `${banner('Журнал', 'Кӣ, кай ва чиро дид ё иваз кард. Сабтҳоро иваз ё нест кардан мумкин нест.')}
      <div class="bar"><select id="aa"><option value="">Ҳамаи амалҳо</option>${Object.entries(ACT).map(([k, [, l]]) => `<option value="${k}" ${v.action === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
        ${offs.length ? `<select id="ao"><option value="">Ҳамаи кормандон</option>${offs.map(o => `<option value="${o.id}" ${+v.official === o.id ? 'selected' : ''}>${esc(o.full_name)}</option>`).join('')}</select>` : ''}
        <label class="dlab">Аз сана <input type="date" id="af" value="${esc(v.from)}"></label><label class="dlab">то <input type="date" id="at" value="${esc(v.to)}"></label></div>
      <div class="alog" id="al"></div><div style="text-align:center"><button class="btn ghost hidden" id="amore">Боз нишон додан</button></div>`;
    let last = null;
    const load = async more => {
      const rows = await api('/api/m/audit?' + qs({ ...v, before: more ? last : '' }));
      if (!more) $('#al').innerHTML = '';
      $('#al').insertAdjacentHTML('beforeend', rows.map(a => { const [ic, l] = ACT[a.action] || ['•', a.action]; return `<div class="arow ${a.action === 'login_failed' ? 'warn' : ''}">
        <span class="aic">${ic}</span><div class="ax"><b>${esc(a.official_name)}</b> <span>${l}</span>
        ${a.student_name ? ` · <button class="alink" data-st="${a.student_id}">👤 ${esc(a.student_name)}</button>` : ''}${a.school_name && !a.student_name ? ` · <button class="alink" data-sc="${a.school_id}">🏫 ${esc(a.school_name)}</button>` : ''}
        ${a.details && a.action !== 'view_student' ? `<small>${esc(a.details)}</small>` : ''}<small class="am">${esc(LEVEL[a.official_level] || '')}${a.official_district ? ' · ' + esc(a.official_district) : a.official_region ? ' · ' + esc(regionName(a.official_region)) : ''}${a.ip ? ' · IP ' + esc(a.ip) : ''}</small></div>
        <time>${fmt(a.at)}</time></div>`; }).join('') || (more ? '' : '<p class="empty">Сабт нест.</p>'));
      if (rows.length) last = rows[rows.length - 1].id;
      $('#amore').classList.toggle('hidden', rows.length < 100);
    };
    const re = () => { v.action = $('#aa').value; v.official = $('#ao')?.value || ''; v.from = $('#af').value; v.to = $('#at').value; load(false).catch(err => toast(err.message)); };
    ['#aa', '#ao', '#af', '#at'].forEach(s => { if ($(s)) $(s).onchange = re; });
    $('#amore').onclick = () => load(true).catch(err => toast(err.message));
    $('#al').onclick = e => { const st = e.target.closest('[data-st]'), sc = e.target.closest('[data-sc]'); if (st) X.studentCard(+st.dataset.st); if (sc) X.schoolPage(+sc.dataset.sc); };
    await load(false);
  }

  MAORIF._.views.audit = vAudit;
})();
