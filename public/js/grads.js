// Хатмкунандагон (синфи 9 ва 11) ва ҷойи дохилшавӣ.
/* ---------- Хатмкунандагон ---------- */
let gf = { q: '', year: '', type: '', gc: '' };
const finY = r => r.grad_year || (r.admitted_year + (11 - r.class_num) + 1);
async function viewGrads() {
  const allRows = await api('/api/students?status=graduated'), ofGc = r => gcOf(r.status === 'graduated' ? r : { grad_class: 11 });
  const rows = allRows.filter(r => !gf.gc || ofGc(r) === +gf.gc), rec = rows.filter(r => r.status === 'graduated'), unrec = rows.filter(r => r.status !== 'graduated');
  const T = { college: 0, university: 0, other: 0 }; rec.forEach(r => T[r.dest_type]++);
  const years = [...new Set(rows.map(finY))].sort((a, b) => b - a), kp = (n, l, col) => `<div class="kpi" style="border-top-color:${col}"><b data-count="${n}">${n}</b><span>${l}</span></div>`;
  const n9 = allRows.filter(r => ofGc(r) === 9).length;
  $('#main').innerHTML = `${banner('Хатмкунандагон', 'Пас аз синфи 11 ва синфи 9 — ҷойи дохилшавӣ: донишгоҳ, коллеҷ ё ҷойи дигар', '<button class="btn gold" id="addGr">+ Хатмкунандаи пештара</button>')}
  <div class="pills">${[['', 'Ҳама', allRows.length], ['11', '🎓 Синфи 11', allRows.length - n9], ['9', '📗 Синфи 9', n9]].map(([k, l, n]) => `<button class="pill ${gf.gc === k ? 'on' : ''}" data-gcf="${k}">${l}<b>${n}</b></button>`).join('')}</div>
  <div class="kpis"><div class="kpi main"><b data-count="${rows.length}">${rows.length}</b><span>${gf.gc === '9' ? 'баъд аз синфи 9 рафтанд' : gf.gc === '11' ? 'синфи 11-ро хатм карданд' : 'ҳамагӣ хатмкунанда'}</span></div>
   ${kp(T.college, 'ба коллеҷ · ' + pc(T.college, rec.length), 'var(--gold)')}${kp(T.university, 'ба донишгоҳ · ' + pc(T.university, rec.length), 'var(--univ)')}${kp(T.other, 'ҷойи дигар · ' + pc(T.other, rec.length), '#7d8aa0')}
   ${unrec.length ? kp(unrec.length, 'дохилшавӣ ворид нашудааст', 'var(--rose)') : ''}</div>
  <div class="bar"><input id="gq" placeholder="🔍 Ҷустуҷӯ: ном ё фамилия…" value="${esc(gf.q)}"><select id="gy"><option value="">Ҳама солҳо</option>${years.map(y => `<option ${gf.year == y ? 'selected' : ''}>${y}</option>`).join('')}</select>
   <select id="gt">${[['', 'Ҳама ҷойҳо'], ['college', 'Коллеҷ'], ['university', 'Донишгоҳ'], ['other', 'Дигар'], ['none', 'Ворид нашудааст']].map(([k, l]) => `<option value="${k}" ${gf.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
  <div class="cnt" id="gc"></div><div class="grid" id="gl"></div>`;
  const draw = () => {
    const q = gf.q.toLowerCase(), v = rows.filter(r => (!gf.year || finY(r) == gf.year) && (!q || `${r.name} ${r.familiya} ${r.otch || ''}`.toLowerCase().includes(q)) && (!gf.type || (gf.type === 'none' ? r.status !== 'graduated' : r.dest_type === gf.type)))
      .sort((a, b) => finY(b) - finY(a) || a.familiya.localeCompare(b.familiya));
    $('#gc').textContent = v.length + ' нафар'; const all = v.length; v.splice(glim);
    $('#gl').innerHTML = (v.length ? v.map(r => `<article class="card tilt grad" data-id="${r.id}">${photo(r)}<div style="flex:1;min-width:0"><h3>${esc(r.familiya)} ${esc(r.name)}</h3>
      ${r.status === 'graduated' ? `<span class="b b-grad">${gcOf(r) === 9 ? '📗 Синфи 9 · ' : '🎓 '}${finY(r)}</span><span class="b ${r.dest_type === 'college' ? 'b-in' : ''}">${DEST[r.dest_type]}: ${esc(r.dest_name)}</span>${r.dest_note ? `<div class="code">${esc(r.dest_note)}</div>` : ''}` : `<span class="b b-grad">🎓 ${finY(r)}</span><span class="b b-wait">⚠ Дохилшавӣ ворид нашудааст</span>`}
      <div style="margin-top:9px"><button class="btn sm ${r.status === 'graduated' ? 'ghost' : ''}" data-gr="${r.id}">${r.status === 'graduated' ? '✎ Тағйири ҷой' : '+ Ворид кардани ҷой'}</button></div></div></article>`).join('')
      : '<p class="empty" style="grid-column:1/-1">Хатмкунанда ёфт нашуд.</p>') + (all > glim ? `<button class="btn ghost more" id="gmore">Боз нишон додан · ${all - glim} нафари дигар</button>` : '');
    if ($('#gmore')) $('#gmore').onclick = e => { e.stopPropagation(); glim += 240; draw(); };
  };
  let glim = 120;
  draw(); $('#addGr').onclick = gradNewForm;
  $$('[data-gcf]').forEach(b => b.onclick = () => { gf.gc = b.dataset.gcf; viewGrads(); });
  $('#gq').oninput = e => { gf.q = e.target.value; draw(); }; $('#gy').onchange = e => { gf.year = e.target.value; draw(); }; $('#gt').onchange = e => { gf.type = e.target.value; draw(); };
  $('#gl').onclick = e => {
    const bt = e.target.closest('[data-gr]');
    if (bt) { const r = rows.find(x => x.id == bt.dataset.gr); gradForm(r, r, () => { closeModal(); toast('Ҷойи дохилшавӣ захира шуд 🎓'); viewGrads(); }); return; }
    const c = e.target.closest('.card'); if (c) detail(c.dataset.id);
  };
}
