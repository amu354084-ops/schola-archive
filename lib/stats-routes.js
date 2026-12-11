// Нусхаи эҳтиётии мактаб ва омор.
module.exports = function (app, c) {
  const { q, wrap, acYear, PERSONAL, auth } = c;
  const { NEWS_COLS, redactCard } = c;   // аз school-routes ва student-routes

/* ---------- Нусхаи эҳтиётии мактаб (боргирӣ) ---------- */
app.get('/api/export', auth, wrap(async (req, res) => {
  const sid = req.school.id;
  const school = (await q('SELECT slug,name,region,city,kind,number,address,phone,email,director_name,about,created_at FROM schools WHERE id=$1', [sid])).rows[0];
  const ids = (await q('SELECT DISTINCT student_id FROM enrollments WHERE school_id=$1', [sid])).rows.map(r => r.student_id);
  const students = ids.length ? (await q(`SELECT id,code,${PERSONAL.join(',')},(coalesce(photo,'')<>'') AS has_photo,created_at FROM students WHERE id = ANY($1::int[]) ORDER BY familiya,name`, [ids])).rows : [];
  const enrollments = ids.length ? (await q('SELECT * FROM enrollments WHERE student_id = ANY($1::int[]) ORDER BY student_id,created_at,id', [ids])).rows : [];
  const log = ids.length ? (await q('SELECT student_id,school_id,school_name,action,details,created_at FROM change_log WHERE student_id = ANY($1::int[]) ORDER BY id', [ids])).rows : [];
  const transfers = (await q('SELECT * FROM transfers WHERE from_school_id=$1 OR to_school_id=$1 ORDER BY id', [sid])).rows;
  const news = (await q(`SELECT ${NEWS_COLS},hidden FROM news WHERE school_id=$1 ORDER BY id`, [sid])).rows;
  const by = {}; enrollments.forEach(e => (by[e.student_id] ??= []).push(e)); const lg = {}; log.forEach(l => (lg[l.student_id] ??= []).push(l));
  const me = new Set([sid]);
  students.forEach((s, i) => { const r = redactCard({ student: s, enrollments: by[s.id] || [], log: lg[s.id] || [] }, me); students[i] = r.student; by[s.id] = r.enrollments; lg[s.id] = r.log; });
  const name = `arxiv-${school.slug}-${new Date().toISOString().slice(0, 10)}.json`;
  res.set({ 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"` });
  res.send(JSON.stringify({ format: 'schola-archive/1', exported_at: new Date().toISOString(), school,
    students: students.map(s => ({ ...s, enrollments: by[s.id] || [], log: lg[s.id] || [] })), transfers, news }, null, 1));
}));

/* ---------- Омор ---------- */
async function schoolStats(sid) {
  const ay = acYear(), P = [sid, ay];
  // Ҳама «сол» = соли таҳсил (аз 1 сентябр). Хатм ба соли таҳсиле тааллуқ дорад, ки дар моҳи июн ба охир мерасад.
  const adm = (await q(`SELECT admitted_year y, count(*)::int total,
      count(*) FILTER (WHERE class_num=1)::int first_grade,
      count(*) FILTER (WHERE from_school_name IS NOT NULL)::int from_other
    FROM enrollments WHERE school_id=$1 AND NOT retro GROUP BY 1 ORDER BY 1`, [sid])).rows;
  const admc = (await q(`SELECT admitted_year y, class_num c, count(*)::int n FROM enrollments
    WHERE school_id=$1 AND NOT retro GROUP BY 1,2`, [sid])).rows;
  const out = (await q(`SELECT (CASE WHEN substr(left_date,6,2)::int >= 9 THEN substr(left_date,1,4)::int ELSE substr(left_date,1,4)::int - 1 END) y,
      count(*)::int n FROM enrollments WHERE school_id=$1 AND status='transferred' AND left_date ~ '^\\d{4}-\\d{2}-\\d{2}' GROUP BY 1`, [sid])).rows;
  const gr = (await q(`SELECT grad_year - 1 y, dest_type t, coalesce(grad_class,11)::int c, count(*)::int n FROM enrollments
    WHERE school_id=$1 AND status='graduated' GROUP BY 1,2,3`, [sid])).rows;
  const unrec = (await q(`SELECT admitted_year + 11 - class_num y, count(*)::int n FROM enrollments
    WHERE school_id=$1 AND status='active' AND class_num+$2-admitted_year>11 GROUP BY 1`, P)).rows;
  const now = (await q(`SELECT class_num+$2-admitted_year c, count(*)::int n FROM (
      SELECT DISTINCT ON (student_id) * FROM enrollments WHERE school_id=$1 ORDER BY student_id,created_at DESC,id DESC) e
    WHERE status='active' AND class_num+$2-admitted_year<=11 GROUP BY 1`, P)).rows;
  return { year: ay, adm, admc, out, gr, unrec, now };
}
app.get('/api/stats', auth, wrap(async (req, res) => res.json(await schoolStats(req.school.id))));

  return { schoolStats };
};
