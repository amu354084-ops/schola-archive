// Интиқол байни мактабҳо, рафтан берун аз система ва баргардонидан.
module.exports = function (app, c) {
  const { q, tx, bad, wrap, toInt, txt, idParam, LETTERS, today, acYear, logIt, auth, latest, needAccess } = c;

/* ---------- Интиқол байни мактабҳо ---------- */
app.post('/api/students/:id/transfer', auth, wrap(async (req, res) => {
  await needAccess(req); const id = +req.params.id, to = toInt(req.body.to_school_id);
  const cur = await latest(id);
  if (cur.school_id !== req.school.id || cur.status !== 'active') throw bad('Танҳо хонандаи ҳозира мехонандаро интиқол додан мумкин аст', 403);
  if (!to || to === req.school.id || !(await q(`SELECT 1 FROM schools WHERE id=$1 AND status='approved'`, [to])).rowCount) throw bad('Мактаби мақсад нодуруст аст');
  if (!txt(req.body.reason)) throw bad('Сабаби рафтанро нависед');
  if ((await q(`SELECT 1 FROM transfers WHERE student_id=$1 AND status='pending'`, [id])).rowCount) throw bad('Дархости интиқол аллакай фиристода шудааст');
  await tx(async c => {
    await c.query('INSERT INTO transfers(student_id,enrollment_id,from_school_id,to_school_id,reason) VALUES($1,$2,$3,$4,$5)', [id, cur.id, req.school.id, to, txt(req.body.reason)]);
    await logIt(c, id, req.school, 'Дархости интиқол', 'Сабаб: ' + req.body.reason);
  });
  const st = (await q('SELECT familiya, name FROM students WHERE id=$1', [id])).rows[0];
  c.notify?.(to, 'transfer', { kind: 'new', school: req.school.name, student: `${st.familiya} ${st.name}` });
  res.json({ ok: true });
}));

// Рафтан берун аз система: ба хориҷа, ба мактабе, ки дар АРХИВ нест, ё қатъи таҳсил
const LEAVE = { abroad: 'Ба хориҷи кишвар рафт', outside: 'Ба мактабе рафт, ки дар система нест', dropout: 'Таҳсилро қатъ кард', other: 'Сабаби дигар' };
app.post('/api/students/:id/leave', auth, wrap(async (req, res) => {
  await needAccess(req); const id = +req.params.id, b = req.body;
  const cur = await latest(id);
  if (cur.school_id !== req.school.id || cur.status !== 'active') throw bad('Танҳо хонандаи ҳозира мехонандаро сабт кардан мумкин аст', 403);
  if (!LEAVE[b.kind]) throw bad('Сабабро интихоб кунед');
  const where = txt(b.destination); if (b.kind !== 'dropout' && !where) throw bad('Нависед, ки ба куҷо рафт (кишвар, шаҳр ё номи мактаб)');
  const date = /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : today();
  if (date > today()) throw bad('Сана наметавонад дар оянда бошад');
  if ((await q(`SELECT 1 FROM transfers WHERE student_id=$1 AND status='pending'`, [id])).rowCount) throw bad('Аввал дархости интиқоли кушодаро бекор кунед');
  const [y, m] = date.split('-').map(Number), ay = m >= 9 ? y : y - 1;
  const lc = Math.min(11, Math.max(cur.class_num, cur.class_num + ay - cur.admitted_year));
  const toName = b.kind === 'dropout' ? 'Таҳсилро қатъ кард' : `${where} (берун аз система)`;
  const reason = [LEAVE[b.kind], txt(b.note)].filter(Boolean).join('. ');
  await tx(async c => {
    await c.query(`UPDATE enrollments SET status='transferred',left_date=$2,left_reason=$3,to_school_id=NULL,to_school_name=$4,left_class=$5,left_letter=$6 WHERE id=$1`, [cur.id, date, reason, toName, lc, cur.class_letter]);
    await logIt(c, id, req.school, 'Аз мактаб рафт', `${toName}; ${reason}; ${date}`);
  });
  res.json({ ok: true });
}));
// Агар хато сабт шуда бошад: хонандаро ба мактаб бармегардонад (танҳо барои рафтан берун аз система)
app.post('/api/students/:id/restore', auth, wrap(async (req, res) => {
  await needAccess(req); const id = +req.params.id;
  const cur = await latest(id);
  if (cur.school_id !== req.school.id || cur.status !== 'transferred' || cur.to_school_id) throw bad('Ин амал имконнопазир аст', 403);
  await tx(async c => {
    await c.query(`UPDATE enrollments SET status='active',left_date=NULL,left_reason=NULL,to_school_name=NULL,left_class=NULL,left_letter=NULL WHERE id=$1`, [cur.id]);
    await logIt(c, id, req.school, 'Ба мактаб баргардонида шуд', `Пештар сабт шуда буд: ${cur.to_school_name}, ${cur.left_date}`);
  });
  res.json({ ok: true });
}));

app.get('/api/transfers', auth, wrap(async (req, res) => {
  const base = `SELECT t.id,t.status,t.reason,t.created_at,s.id student_id,s.name,s.familiya,s.code,
      fs.name from_name,ts.name to_name,e.class_num,e.admitted_year,e.class_letter
    FROM transfers t JOIN students s ON s.id=t.student_id JOIN schools fs ON fs.id=t.from_school_id
    JOIN schools ts ON ts.id=t.to_school_id JOIN enrollments e ON e.id=t.enrollment_id`;
  res.json({
    incoming: (await q(base + ` WHERE t.to_school_id=$1 AND t.status='pending' ORDER BY t.created_at DESC`, [req.school.id])).rows,
    outgoing: (await q(base + ` WHERE t.from_school_id=$1 ORDER BY t.created_at DESC LIMIT 50`, [req.school.id])).rows
  });
}));

app.post('/api/transfers/:id/accept', auth, wrap(async (req, res) => {
  const cn = toInt(req.body.class_num); if (!cn || cn < 1 || cn > 11) throw bad('Синфро интихоб кунед');
  const letter = LETTERS.includes(req.body.class_letter) ? req.body.class_letter : null;
  const t0 = await tx(async c => {
    const t = (await c.query(`SELECT * FROM transfers WHERE id=$1 AND to_school_id=$2 AND status='pending' FOR UPDATE`, [idParam(req.params.id), req.school.id])).rows[0];
    if (!t) throw bad('Дархост ёфт нашуд', 404);
    const old = (await c.query('SELECT * FROM enrollments WHERE id=$1 FOR UPDATE', [t.enrollment_id])).rows[0];
    if (old.status !== 'active') throw bad('Хонанда дигар фаъол нест');
    const lc = Math.min(11, Math.max(old.class_num, old.class_num + acYear() - old.admitted_year));
    await c.query(`UPDATE enrollments SET status='transferred',left_date=$2,left_reason=$3,to_school_id=$4,to_school_name=$5,left_class=$6,left_letter=$7 WHERE id=$1`, [old.id, today(), t.reason, req.school.id, req.school.name, lc, old.class_letter]);
    await c.query(`INSERT INTO enrollments(student_id,school_id,school_name,admitted_date,admitted_year,class_num,class_letter,from_school_id,from_school_name)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`, [t.student_id, req.school.id, req.school.name, today(), acYear(), cn, letter, old.school_id, old.school_name]);
    await c.query(`UPDATE transfers SET status='accepted',resolved_at=now() WHERE id=$1`, [t.id]);
    await logIt(c, t.student_id, req.school, 'Қабул шуд', `Аз мактаби «${old.school_name}» (синфи ${lc}${old.class_letter || ''}), ${today()}; ба синфи ${cn}${letter || ''}`);
    return t;
  });
  c.notify?.(t0.from_school_id, 'transfer', { kind: 'accepted', school: req.school.name });
  res.json({ ok: true });
}));

const resolve = (status, who) => wrap(async (req, res) => {
  const col = who === 'to' ? 'to_school_id' : 'from_school_id';
  const t0 = await tx(async c => {
    const t = (await c.query(`UPDATE transfers SET status=$3,resolved_at=now() WHERE id=$1 AND ${col}=$2 AND status='pending' RETURNING student_id, from_school_id, to_school_id`, [idParam(req.params.id), req.school.id, status])).rows[0];
    if (!t) throw bad('Дархост ёфт нашуд', 404);
    await logIt(c, t.student_id, req.school, status === 'rejected' ? 'Интиқол рад шуд' : 'Дархости интиқол бекор шуд');
    return t;
  });
  // ба тарафи дигар: рад шуд (ба фиристанда) ё бекор шуд (ба қабулкунанда)
  c.notify?.(who === 'to' ? t0.from_school_id : t0.to_school_id, 'transfer', { kind: status, school: req.school.name });
  res.json({ ok: true });
});
app.post('/api/transfers/:id/reject', auth, resolve('rejected', 'to'));
app.post('/api/transfers/:id/cancel', auth, resolve('cancelled', 'from'));

};
