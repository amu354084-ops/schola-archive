// Чат байни мактабҳо: матн, сурат, видео ва файл; ✓ фиристода · ✓✓ расид · ✓✓ сабз — хонда шуд.
// Паёмҳо фавран тавассути Server-Sent Events (/api/chat/stream) мерасанд — бе китобхонаи иловагӣ.
// Ҳузур («онлайн») = мактаб ақаллан як пайвасти кушода дорад. Барои як сервер (Render) пешбинӣ шудааст.

// Ҳаҷми файл маҳдуд нест: файл қисм-қисм (4 МБ) дар база нигоҳ дошта ва қисм-қисм фиристода мешавад,
// бинобар ин сервер барои файли 2 ГБ ҳам ҳамагӣ чанд МБ хотира истифода мебарад. Ягона ҳад — ҳаҷми база.
// CHAT_MAX_GB (ихтиёрӣ) — агар гузошта шавад, вақте ки ҳамаи файлҳои чат ба ин ҳаҷм расанд, файли нав қабул намешавад.
const CHUNK = 4 * 1024 * 1024;
const LIMIT = { text: 65536 };
const MAXB = +process.env.CHAT_MAX_GB > 0 ? +process.env.CHAT_MAX_GB * 1073741824 : 0;
// Танҳо ин навъҳо дар браузер кушода мешаванд; дигар ҳама (html, svg, js…) танҳо боргирӣ мешаванд — ҳимоя аз XSS
const INLINE = /^(image\/(jpeg|png|webp|gif)|video\/(mp4|webm|quicktime|ogg)|audio\/(mpeg|mp4|ogg|wav|webm|aac)|application\/pdf)$/;

module.exports = function (app, c) {
  const { q, tx, wrap, bad, toInt, txt, auth, idParam } = c;

  /* ---------- Пайвастҳои зинда ---------- */
  const streams = new Map();                       // schoolId → Set(res)
  const online = sid => (streams.get(sid)?.size || 0) > 0;
  const send = (sid, event, data) => {
    for (const res of streams.get(sid) || []) { try { res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); } catch { } }
  };
  c.notify = send;   // огоҳиномаҳои дигар бахшҳо (масалан интиқол) бо ҳамин пайвасти зинда мераванд
  // ба кадом мактабҳо хабари «онлайн/офлайн»-и ин мактаб фиристода шавад — ба онҳое, ки бо ӯ сӯҳбат доранд
  const partners = async sid => (await q(`SELECT DISTINCT CASE WHEN from_school=$1 THEN to_school ELSE from_school END p
    FROM chat_messages WHERE from_school=$1 OR to_school=$1`, [sid])).rows.map(r => r.p);
  const presence = async (sid, isOn, lastSeen) => {
    for (const p of await partners(sid)) if (online(p)) send(p, 'presence', { school: sid, online: isOn, last_seen: lastSeen || null });
  };
  // Паёмҳое, ки ҳангоми офлайн будан омада буданд, ҳоло «расид» (✓✓) мешаванд
  async function markDelivered(sid) {
    const rows = (await q(`UPDATE chat_messages SET delivered_at=now() WHERE to_school=$1 AND delivered_at IS NULL RETURNING id, from_school, delivered_at`, [sid])).rows;
    const by = new Map(); rows.forEach(r => (by.get(r.from_school) || by.set(r.from_school, []).get(r.from_school)).push(r.id));
    for (const [from, ids] of by) send(from, 'status', { ids, delivered_at: rows[0].delivered_at });
  }
  // мактаб баста шуд — пайвастҳояш қатъ мешаванд
  function kick(sid) { for (const res of streams.get(sid) || []) { try { res.end(); } catch { } } streams.delete(sid); }

  app.get('/api/chat/stream', auth, (req, res) => {
    const sid = req.school.id, was = online(sid);
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'Connection': 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 3000\n\n');
    if (!streams.has(sid)) streams.set(sid, new Set());
    streams.get(sid).add(res);
    res.write(`event: hello\ndata: ${JSON.stringify({ school: sid })}\n\n`);
    if (!was) { presence(sid, true).catch(() => { }); markDelivered(sid).catch(() => { }); }
    const ping = setInterval(() => { try { res.write(': ping\n\n'); } catch { } }, 25000);   // пайваст аз ҷониби прокси баста нашавад
    req.on('close', () => {
      clearInterval(ping); const set = streams.get(sid); if (set) { set.delete(res); if (!set.size) streams.delete(sid); }
      if (!online(sid)) q(`INSERT INTO chat_presence(school_id,last_seen) VALUES($1,now()) ON CONFLICT (school_id) DO UPDATE SET last_seen=now() RETURNING last_seen`, [sid])
        .then(r => presence(sid, false, r.rows[0].last_seen)).catch(() => { });
    });
  });

  /* ---------- Маълумот ---------- */
  const MSG = `m.id, m.from_school, m.to_school, m.body, m.created_at, m.delivered_at, m.read_at, m.file_id, f.name file_name, f.type file_type, f.size::float8 file_size`;
  const peerInfo = async (me, id) => {
    const s = (await q(`SELECT s.id, s.name, s.director_name, s.city, s.region, s.status, p.last_seen FROM schools s LEFT JOIN chat_presence p ON p.school_id=s.id WHERE s.id=$1`, [id])).rows[0];
    if (!s || s.id === me) throw bad('Мактаб ёфт нашуд', 404);
    // мактаби тасдиқнашуда ё басташуда: танҳо агар аллакай сӯҳбат бошад (таърих мемонад, вале фиристодан мумкин нест)
    if (s.status !== 'approved' && !(await q('SELECT 1 FROM chat_messages WHERE (from_school=$1 AND to_school=$2) OR (from_school=$2 AND to_school=$1) LIMIT 1', [me, id])).rowCount)
      throw bad('Мактаб ёфт нашуд', 404);
    return { ...s, online: online(s.id), can_send: s.status === 'approved' };
  };
  const peerParam = req => idParam(req.params.peer);

  // ҷустуҷӯи мактаб ё директор барои сӯҳбати нав
  app.get('/api/chat/search', auth, wrap(async (req, res) => {
    // ҳар калима бояд ёфт шавад (масалан «Хуҷанд 5»); ҳарфҳои тоҷикӣ ва русӣ баробаранд: «Рахимов» = «Раҳимов»
    const P = [req.school.id], words = (txt(req.query.q) || '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
    const HAY = `translate(lower(s.name||' '||coalesce(s.director_name,'')||' '||coalesce(s.city,'')||' '||s.login), 'ҳҷӣқғӯё', 'хчикгуе')`;
    const w = words.map(x => { P.push('%' + x.replace(/[ҳҷӣқғӯё]/g, c => 'хчикгуе'['ҳҷӣқғӯё'.indexOf(c)]).replace(/[\\%_]/g, '\\$&') + '%'); return ` AND ${HAY} LIKE $${P.length}`; }).join('');
    const rows = (await q(`SELECT s.id, s.name, s.director_name, s.city, s.region FROM schools s WHERE s.status='approved' AND s.id<>$1${w}
      ORDER BY s.city NULLS LAST, s.number NULLS LAST, s.name LIMIT 40`, P)).rows;
    res.json(rows.map(r => ({ ...r, online: online(r.id) })));
  }));
  // рӯйхати сӯҳбатҳо: паёми охирин, шумораи хонданашуда, онлайн
  app.get('/api/chat/conversations', auth, wrap(async (req, res) => {
    const me = req.school.id;
    const rows = (await q(`WITH m AS (SELECT CASE WHEN from_school=$1 THEN to_school ELSE from_school END peer, id FROM chat_messages WHERE from_school=$1 OR to_school=$1),
        last AS (SELECT peer, max(id) id FROM m GROUP BY peer),
        unread AS (SELECT from_school peer, count(*)::int n FROM chat_messages WHERE to_school=$1 AND read_at IS NULL GROUP BY 1)
      SELECT l.peer, ${MSG}, coalesce(u.n,0) unread, s.name, s.director_name, s.city, s.status, p.last_seen
      FROM last l JOIN chat_messages m ON m.id=l.id LEFT JOIN chat_files f ON f.id=m.file_id JOIN schools s ON s.id=l.peer
      LEFT JOIN unread u ON u.peer=l.peer LEFT JOIN chat_presence p ON p.school_id=l.peer ORDER BY m.id DESC LIMIT 300`, [me])).rows;
    res.json(rows.map(r => ({ ...r, online: online(r.peer) })));
  }));
  app.get('/api/chat/unread', auth, wrap(async (req, res) =>
    res.json({ n: (await q('SELECT count(*)::int n FROM chat_messages WHERE to_school=$1 AND read_at IS NULL', [req.school.id])).rows[0].n })));
  app.get('/api/chat/peer/:peer', auth, wrap(async (req, res) => res.json(await peerInfo(req.school.id, peerParam(req)))));
  // паёмҳо (50-тоӣ, аз нав ба кӯҳна; ?before=id барои пештараҳо)
  app.get('/api/chat/peer/:peer/messages', auth, wrap(async (req, res) => {
    const me = req.school.id, peer = peerParam(req); await peerInfo(me, peer);
    const before = toInt(req.query.before);
    const rows = (await q(`SELECT ${MSG} FROM chat_messages m LEFT JOIN chat_files f ON f.id=m.file_id
      WHERE ((m.from_school=$1 AND m.to_school=$2) OR (m.from_school=$2 AND m.to_school=$1)) AND ($3::bigint IS NULL OR m.id < $3)
      ORDER BY m.id DESC LIMIT 51`, [me, peer, before])).rows;
    res.json({ messages: rows.slice(0, 50).reverse(), more: rows.length > 50 });
  }));

  // паём ба базa ва фавран ба ҳарду тараф (ҳамаи равзанаҳои кушода)
  async function deliver(cq, me, peer, body, fileId) {
    const on = online(peer);
    const id = (await cq(`INSERT INTO chat_messages(from_school,to_school,body,file_id,delivered_at) VALUES($1,$2,$3,$4,${on ? 'now()' : 'NULL'}) RETURNING id`, [me, peer, body, fileId])).rows[0].id;
    return id;
  }
  // cid — рақами муваққатии паём дар браузери фиристанда (то ҳубобчаи «🕓» бе аз нав кашидан ба ✓ иваз шавад)
  const cidOf = v => /^[\w-]{1,40}$/.test(String(v ?? '')) ? String(v) : null;
  async function publish(id, cid) {
    const m = (await q(`SELECT ${MSG}, fs.name from_name FROM chat_messages m LEFT JOIN chat_files f ON f.id=m.file_id JOIN schools fs ON fs.id=m.from_school WHERE m.id=$1`, [id])).rows[0];
    const own = cid ? { ...m, cid } : m;
    send(m.to_school, 'message', m); send(m.from_school, 'message', own);
    return own;
  }
  app.post('/api/chat/peer/:peer/send', auth, wrap(async (req, res) => {
    const me = req.school.id, peer = peerParam(req), p = await peerInfo(me, peer);
    if (!p.can_send) throw bad('Ин мактаб ҳоло дастрас нест — паём фиристода намешавад', 403);
    const body = txt(req.body.body); if (!body) throw bad('Паём холӣ аст');
    if (body.length > LIMIT.text) throw bad(`Паём аз ҳад дароз аст (то ${LIMIT.text} аломат)`);
    res.json(await publish(await deliver(q, me, peer, body, null), cidOf(req.body.cid)));
  }));
  /* ---------- Файлҳо (бе маҳдудияти ҳаҷм) ---------- */
  const fileMeta = (name, type) => ({
    name: (txt(name) || 'файл').replace(/[\\/\x00-\x1f]/g, '_').slice(0, 180),
    type: /^[\w.+-]+\/[\w.+-]+$/.test(type || '') ? String(type).toLowerCase() : 'application/octet-stream' });
  const captionOf = v => { const c = txt(v); if (c && c.length > LIMIT.text) throw bad('Шарҳ аз ҳад дароз аст'); return c; };
  async function storageOk(add) {
    if (!MAXB) return;
    const used = (await q('SELECT coalesce(sum(size),0)::float8 n FROM chat_files')).rows[0].n;
    if (used + add > MAXB) throw bad('Ҷойи файлҳои чат дар база пур шуд — ба маъмури сайт муроҷиат кунед', 507);
  }
  const aborted = e => !e.status && (e.code === 'ECONNRESET' || e.code === 'ERR_STREAM_PREMATURE_CLOSE' || /aborted/i.test(e.message || ''));
  const newFile = (me, peer, m, size) => q('INSERT INTO chat_files(owner_school,peer_school,name,type,size,chunk,done) VALUES($1,$2,$3,$4,$5,$6,false) RETURNING id', [me, peer, m.name, m.type, size, CHUNK]).then(r => r.rows[0].id);
  const savePart = (fid, n, data) => q('INSERT INTO chat_file_parts(file_id,n,data) VALUES($1,$2,$3) ON CONFLICT (file_id,n) DO UPDATE SET data=EXCLUDED.data', [fid, n, data]);
  // файл тамом шуд → паём (дар як транзаксия, то ду бор фиристода нашавад)
  const finishFile = (me, fid, caption) => tx(async cn => {
    const f = (await cn.query('SELECT id, size::float8 size, chunk, done, peer_school FROM chat_files WHERE id=$1 AND owner_school=$2 FOR UPDATE', [fid, me])).rows[0];
    if (!f || !f.chunk || !f.peer_school) throw bad('Файл ёфт нашуд', 404);
    if (f.done) throw bad('Ин файл аллакай фиристода шудааст', 409);
    const r = (await cn.query('SELECT count(*)::int n, coalesce(sum(length(data)),0)::float8 b FROM chat_file_parts WHERE file_id=$1', [fid])).rows[0];
    if (!f.size || r.n !== Math.ceil(f.size / f.chunk) || r.b !== f.size) throw bad('Файл пурра нарасид — боз кӯшиш кунед', 409);
    if (!(await peerInfo(me, f.peer_school)).can_send) throw bad('Ин мактаб ҳоло дастрас нест — паём фиристода намешавад', 403);
    await cn.query('UPDATE chat_files SET done=true WHERE id=$1', [fid]);
    return deliver((t, v) => cn.query(t, v), me, f.peer_school, caption, fid);
  });

  // 1) Бо як дархост (файлҳои хурд ва миёна): бадан — худи файл; ном, навъ ва шарҳ дар суроға.
  //    Файл ҳангоми омадан қисм-қисм ба база навишта мешавад — тамоми файл ҳеҷ гоҳ дар хотира нест.
  app.post('/api/chat/peer/:peer/file', auth, wrap(async (req, res) => {
    const me = req.school.id, peer = peerParam(req), p = await peerInfo(me, peer);
    if (!p.can_send) throw bad('Ин мактаб ҳоло дастрас нест — паём фиристода намешавад', 403);
    const m = fileMeta(req.query.name, req.query.type), caption = captionOf(req.query.caption), declared = toInt(req.headers['content-length']);
    if (declared === 0) throw bad('Файл холӣ аст');
    // бе андозаи эълоншуда ҳадди CHAT_MAX_GB-ро санҷидан намешавад (браузер ҳамеша Content-Length мефиристад)
    if (MAXB && declared === null) throw bad('Андозаи файл маълум нест', 411);
    await storageOk(declared || 0);
    let fid = null, n = 0, size = 0, buf = [], have = 0;
    const flush = async () => {
      if (!have) return;
      if (fid === null) fid = await newFile(me, peer, m, 0);
      await savePart(fid, n++, Buffer.concat(buf, have)); buf = []; have = 0;
    };
    try {
      for await (const ch of req) {
        for (let off = 0; off < ch.length;) {
          const take = Math.min(CHUNK - have, ch.length - off);
          buf.push(ch.subarray(off, off + take)); have += take; size += take; off += take;
          if (have === CHUNK) await flush();
        }
      }
    } catch (e) { throw aborted(e) ? bad('Фиристодани файл қатъ шуд — боз кӯшиш кунед') : e; }   // интернет қатъ шуд
    await flush();
    if (!size) throw bad('Файл холӣ аст');
    await q('UPDATE chat_files SET size=$2 WHERE id=$1', [fid, size]);
    res.json(await publish(await finishFile(me, fid, caption), cidOf(req.query.cid)));
  }));

  // 2) Қисм-қисм (файлҳои калон, интернети суст): оғоз → қисмҳо (ҳар кадом то 4 МБ, бо такрор) → анҷом
  app.post('/api/chat/peer/:peer/upload', auth, wrap(async (req, res) => {
    const me = req.school.id, peer = peerParam(req), p = await peerInfo(me, peer);
    if (!p.can_send) throw bad('Ин мактаб ҳоло дастрас нест — паём фиристода намешавад', 403);
    const size = Number(req.body.size);
    if (!Number.isSafeInteger(size) || size < 1) throw bad('Андозаи файл нодуруст аст');
    await storageOk(size);
    const id = await newFile(me, peer, fileMeta(req.body.name, req.body.type), size);
    res.json({ id, chunk: CHUNK, parts: Math.ceil(size / CHUNK) });
  }));
  app.put('/api/chat/upload/:id/:n', auth, wrap(async (req, res) => {
    const id = idParam(req.params.id), n = toInt(req.params.n);
    const f = (await q('SELECT id, size::float8 size, chunk, done FROM chat_files WHERE id=$1 AND owner_school=$2', [id, req.school.id])).rows[0];
    if (!f || !f.chunk) throw bad('Файл ёфт нашуд', 404);
    if (f.done) throw bad('Ин файл аллакай фиристода шудааст', 409);
    const parts = Math.ceil(f.size / f.chunk);
    if (n === null || n < 0 || n >= parts) throw bad('Рақами қисм нодуруст аст');
    const want = n < parts - 1 ? f.chunk : f.size - f.chunk * (parts - 1);
    const chunks = []; let got = 0;
    try { for await (const ch of req) { got += ch.length; if (got > want) throw bad('Қисм аз андозаи лозимӣ калон аст', 413); chunks.push(ch); } }
    catch (e) { throw aborted(e) ? bad('Қисм пурра нарасид — боз кӯшиш кунед') : e; }
    if (got !== want) throw bad('Қисм пурра нарасид — боз кӯшиш кунед');
    await savePart(id, n, Buffer.concat(chunks, got));
    res.json({ ok: true });
  }));
  app.post('/api/chat/upload/:id/finish', auth, wrap(async (req, res) => {
    const me = req.school.id;
    res.json(await publish(await finishFile(me, idParam(req.params.id), captionOf(req.body.caption)), cidOf(req.body.cid)));
  }));

  // бекор кардани бор: қисмҳои нотамом нест мешаванд (қисмҳои файли фиристодашуда — ҳеҷ гоҳ, база иҷозат намедиҳад)
  app.post('/api/chat/upload/:id/cancel', auth, wrap(async (req, res) => {
    const id = idParam(req.params.id);
    const parts = await tx(async cn => {
      const f = (await cn.query('SELECT done FROM chat_files WHERE id=$1 AND owner_school=$2 FOR UPDATE', [id, req.school.id])).rows[0];
      if (!f) throw bad('Файл ёфт нашуд', 404);
      if (f.done) throw bad('Ин файл аллакай фиристода шудааст', 409);
      return (await cn.query('DELETE FROM chat_file_parts WHERE file_id=$1', [id])).rowCount;
    });
    res.json({ ok: true, parts });
  }));
  // бори партофташуда (интернет қатъ шуд ва дигар давом надод): пас аз як рӯз қисмҳояш ҷойро озод мекунанд
  const sweep = () => q(`DELETE FROM chat_file_parts WHERE file_id IN (SELECT id FROM chat_files WHERE NOT done AND created_at < now() - interval '1 day' FOR UPDATE SKIP LOCKED)`).catch(() => { });
  setTimeout(sweep, 60000).unref(); setInterval(sweep, 6 * 3600 * 1000).unref();

  // «хонда шуд» (✓✓ сабз): ҳамаи паёмҳои ин мактаб ба ман
  app.post('/api/chat/peer/:peer/read', auth, wrap(async (req, res) => {
    const me = req.school.id, peer = peerParam(req); await peerInfo(me, peer);
    const rows = (await q(`UPDATE chat_messages SET read_at=now(), delivered_at=coalesce(delivered_at, now())
      WHERE from_school=$1 AND to_school=$2 AND read_at IS NULL RETURNING id, read_at`, [peer, me])).rows;
    if (rows.length) send(peer, 'status', { ids: rows.map(r => r.id), read_at: rows[0].read_at, delivered_at: rows[0].read_at });
    res.json({ n: rows.length });
  }));
  app.post('/api/chat/peer/:peer/typing', auth, wrap(async (req, res) => {
    const peer = peerParam(req); await peerInfo(req.school.id, peer);   // танҳо ба мактаби мавҷуда ва дастрас
    if (online(peer)) send(peer, 'typing', { school: req.school.id }); res.json({ ok: true });
  }));

  // профил: сурат, видео ва файлҳое, ки дар ҳамин сӯҳбат фиристода шудаанд
  app.get('/api/chat/peer/:peer/media', auth, wrap(async (req, res) => {
    const me = req.school.id, peer = peerParam(req); await peerInfo(me, peer);
    const rows = (await q(`SELECT m.id, m.from_school, m.created_at, m.file_id, f.name file_name, f.type file_type, f.size::float8 file_size, count(*) OVER()::int total
      FROM chat_messages m JOIN chat_files f ON f.id=m.file_id
      WHERE (m.from_school=$1 AND m.to_school=$2) OR (m.from_school=$2 AND m.to_school=$1) ORDER BY m.id DESC LIMIT 200`, [me, peer])).rows;
    res.json({ total: rows[0]?.total || 0, items: rows.map(({ total, ...r }) => r) });
  }));

  // файл танҳо ба фиристанда ва гиранда; видео бо Range (барои iPhone ва гузариш дар видео). Қисм-қисм фиристода мешавад.
  app.get('/api/chat/file/:id', auth, wrap(async (req, res) => {
    const id = idParam(req.params.id), me = req.school.id;
    const f = (await q(`SELECT f.id, f.name, f.type, f.size::float8 size, f.chunk FROM chat_files f WHERE f.id=$1 AND f.done AND (f.owner_school=$2
      OR EXISTS (SELECT 1 FROM chat_messages m WHERE m.file_id=f.id AND (m.to_school=$2 OR m.from_school=$2)))`, [id, me])).rows[0];
    if (!f) throw bad('Файл ёфт нашуд', 404);
    const inline = INLINE.test(f.type) && req.query.dl !== '1';
    res.set({ 'Content-Type': inline ? f.type : 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=86400',
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${encodeURIComponent(f.name).replace(/%/g, '_')}"; filename*=UTF-8''${encodeURIComponent(f.name)}` });
    if (f.type !== 'application/pdf') res.set({ 'Content-Security-Policy': "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; sandbox" });
    let start = 0, end = f.size - 1;
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (m && (m[1] || m[2])) {
      start = m[1] ? +m[1] : Math.max(0, f.size - +m[2]); end = m[1] && m[2] ? Math.min(+m[2], f.size - 1) : f.size - 1;
      if (start >= f.size || start > end) { res.status(416).set({ 'Content-Range': `bytes */${f.size}` }); return res.end(); }
      res.status(206).set({ 'Content-Range': `bytes ${start}-${end}/${f.size}` });
    }
    res.set({ 'Content-Length': String(end - start + 1) });
    if (req.method === 'HEAD') return res.end();
    if (!f.chunk)   // файлҳои пешина (як порча дар худи ҷадвал)
      return res.end((await q('SELECT substring(data from $2 for $3) d FROM chat_files WHERE id=$1', [id, start + 1, end - start + 1])).rows[0].d);
    let closed = false; res.on('close', () => { closed = true; });
    const ready = () => new Promise(r => { const k = () => { res.off('drain', k); res.off('close', k); r(); }; res.on('drain', k); res.on('close', k); });
    for (let n = Math.floor(start / f.chunk), last = Math.floor(end / f.chunk); n <= last && !closed; n++) {
      const a = Math.max(start - n * f.chunk, 0), b = Math.min(end - n * f.chunk, f.chunk - 1);
      const d = (await q('SELECT substring(data from $3 for $4) d FROM chat_file_parts WHERE file_id=$1 AND n=$2', [id, n, a + 1, b - a + 1])).rows[0]?.d;
      if (!d) { res.destroy(); return; }
      if (!res.write(d) && !closed) await ready();
    }
    res.end();
  }));

  return { kick, online };
};
