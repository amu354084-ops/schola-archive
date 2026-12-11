-- АРХИВ: сохтори PostgreSQL.
-- Ин файлро бехатар борҳо иҷро кардан мумкин аст: маълумоти мавҷударо нест намекунад, танҳо навсозӣ мекунад.

CREATE TABLE IF NOT EXISTS schools (
  id            SERIAL PRIMARY KEY,
  slug          TEXT UNIQUE NOT NULL,          -- суроғаи сайт: /s/<slug>
  login         TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name          TEXT NOT NULL,
  region        TEXT,                          -- вилоят (калид аз geo.js)
  city          TEXT,                          -- шаҳр ё ноҳия
  kind          TEXT, number INT,              -- намуд ва рақами муассиса
  name_key      TEXT,                          -- калиди ягонагӣ барои пешгирии такрор
  address TEXT, phone TEXT, email TEXT, director_name TEXT, about TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE schools ADD COLUMN IF NOT EXISTS region TEXT;
ALTER TABLE schools ADD COLUMN IF NOT EXISTS kind TEXT;
ALTER TABLE schools ADD COLUMN IF NOT EXISTS number INT;
ALTER TABLE schools ADD COLUMN IF NOT EXISTS name_key TEXT;
-- Як мактаб дар як шаҳр/ноҳия танҳо як маротиба сабт мешавад
CREATE UNIQUE INDEX IF NOT EXISTS schools_identity ON schools(city, name_key) WHERE name_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS students (
  id SERIAL PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,                   -- рақами ягонаи хонанда дар система
  name TEXT NOT NULL, familiya TEXT NOT NULL, otch TEXT,
  birth_day INT, birth_month INT, birth_year INT,
  kharak TEXT,
  father_name TEXT, father_phone TEXT, mother_name TEXT, mother_phone TEXT,
  address_region TEXT, address_district TEXT, address_street TEXT,   -- суроғаи хона
  photo TEXT,
  created_by INT REFERENCES schools(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE students ADD COLUMN IF NOT EXISTS address_region TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS address_district TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS address_street TEXT;

-- Ҳар як давраи таҳсил дар як мактаб = як сатр. Таърихи мактабҳо ҳеҷ гоҳ нест намешавад.
CREATE TABLE IF NOT EXISTS enrollments (
  id SERIAL PRIMARY KEY,
  student_id INT NOT NULL REFERENCES students(id),
  school_id  INT NOT NULL REFERENCES schools(id),
  school_name TEXT NOT NULL,
  admitted_date TEXT, admitted_year INT NOT NULL,
  class_num INT NOT NULL CHECK (class_num BETWEEN 1 AND 11),
  class_letter TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','transferred','graduated')),
  from_school_id INT, from_school_name TEXT,
  to_school_id INT,   to_school_name TEXT,
  left_date TEXT, left_reason TEXT,
  left_class INT, left_letter TEXT,
  grad_year INT, dest_type TEXT CHECK (dest_type IN ('university','college','other')),
  dest_name TEXT, dest_note TEXT,
  retro BOOLEAN NOT NULL DEFAULT false,        -- хатмкунандаи пешина, ки баъдан дастӣ ворид шудааст
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS left_class INT;
ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS left_letter TEXT;
ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS retro BOOLEAN NOT NULL DEFAULT false;
-- Гурӯҳҳои синф: А, Б, В, Г, Д, Е, Ж, З
ALTER TABLE enrollments DROP CONSTRAINT IF EXISTS enrollments_class_letter_check;
ALTER TABLE enrollments ADD CONSTRAINT enrollments_class_letter_check
  CHECK (class_letter IN ('А','Б','В','Г','Д','Е','Ж','З'));
-- Хатм пас аз синфи 9 ё синфи 11 (сабтҳои пешина = 11)
ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS grad_class SMALLINT;
UPDATE enrollments SET grad_class = 11 WHERE status = 'graduated' AND grad_class IS NULL;
ALTER TABLE enrollments DROP CONSTRAINT IF EXISTS enrollments_grad_class_check;
ALTER TABLE enrollments ADD CONSTRAINT enrollments_grad_class_check CHECK (grad_class IS NULL OR grad_class IN (9, 11));
CREATE UNIQUE INDEX IF NOT EXISTS one_active_enrollment ON enrollments(student_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS enrollments_school ON enrollments(school_id);
-- Индексҳо барои суръат, вақте ки дар база ҳазорҳо мактаб ва садҳо ҳазор хонанда ҳаст
CREATE INDEX IF NOT EXISTS enrollments_student_latest ON enrollments(student_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS enrollments_from_school ON enrollments(from_school_id) WHERE from_school_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS enrollments_to_school ON enrollments(to_school_id) WHERE to_school_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS students_dup ON students(lower(familiya), lower(name), birth_year);

CREATE TABLE IF NOT EXISTS transfers (
  id SERIAL PRIMARY KEY,
  student_id INT NOT NULL REFERENCES students(id),
  enrollment_id INT NOT NULL REFERENCES enrollments(id),
  from_school_id INT NOT NULL REFERENCES schools(id),
  to_school_id   INT NOT NULL REFERENCES schools(id),
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS change_log (
  id SERIAL PRIMARY KEY,
  student_id INT NOT NULL REFERENCES students(id),
  school_id INT, school_name TEXT,
  action TEXT NOT NULL, details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS change_log_student ON change_log(student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS transfers_student ON transfers(student_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS transfers_to ON transfers(to_school_id, status);
CREATE INDEX IF NOT EXISTS transfers_from ON transfers(from_school_id);

-- =====================================================================
-- МАҚОМОТИ МАОРИФ: кормандон, тасдиқи мактабҳо, журнали дастрасӣ
-- =====================================================================
-- Ҳолати мактаб: pending — дар интизори тасдиқ, approved — фаъол, blocked — баста.
-- Мактабҳое, ки пеш аз ин версия сабт шудаанд, худкор «approved» мешаванд.
ALTER TABLE schools ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'approved';
ALTER TABLE schools DROP CONSTRAINT IF EXISTS schools_status_check;
ALTER TABLE schools ADD CONSTRAINT schools_status_check CHECK (status IN ('pending','approved','blocked'));
ALTER TABLE schools ADD COLUMN IF NOT EXISTS must_change_pw BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE schools ADD COLUMN IF NOT EXISTS status_at TIMESTAMPTZ;
ALTER TABLE schools ADD COLUMN IF NOT EXISTS status_by TEXT;
ALTER TABLE schools ADD COLUMN IF NOT EXISTS pw_changed_at TIMESTAMPTZ;   -- сессияҳои пеш аз ин вақт бекоранд
-- Рамзи амниятӣ (4–8 рақам): бе он пароли мактабро иваз кардан мумкин нест (ҳатто агар компютер кушода монда бошад)
ALTER TABLE schools ADD COLUMN IF NOT EXISTS pin_hash TEXT;
ALTER TABLE schools ADD COLUMN IF NOT EXISTS pin_set_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS schools_area ON schools(region, city);

-- Кормандони маориф: ministry — ҳамаи ҷумҳурӣ, region — як вилоят, district — як шаҳр/ноҳия
CREATE TABLE IF NOT EXISTS officials (
  id             SERIAL PRIMARY KEY,
  login          TEXT UNIQUE NOT NULL,
  password_hash  TEXT NOT NULL,
  full_name      TEXT NOT NULL,
  position       TEXT,
  level          TEXT NOT NULL CHECK (level IN ('ministry','region','district')),
  region         TEXT,
  district       TEXT,
  active         BOOLEAN NOT NULL DEFAULT true,
  must_change_pw BOOLEAN NOT NULL DEFAULT false,
  created_by     INT REFERENCES officials(id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (level = 'ministry' OR (level = 'region' AND region IS NOT NULL)
         OR (level = 'district' AND region IS NOT NULL AND district IS NOT NULL))
);

ALTER TABLE officials ADD COLUMN IF NOT EXISTS pw_changed_at TIMESTAMPTZ;
ALTER TABLE officials ADD COLUMN IF NOT EXISTS phone TEXT;   -- телефони корманд (дар «Ҳисоби ман» иваз мешавад)

-- Журнал: ҳар нигоҳ, ҷустуҷӯ, боргирӣ ва амали кормандони маориф. Иваз ва нест кардан манъ аст.
CREATE TABLE IF NOT EXISTS access_log (
  id                BIGSERIAL PRIMARY KEY,
  official_id       INT REFERENCES officials(id),
  official_name     TEXT,
  official_level    TEXT,
  official_region   TEXT,
  official_district TEXT,
  action            TEXT NOT NULL,
  school_id         INT,
  student_id        INT,
  details           TEXT,
  ip                TEXT,
  at                TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS access_log_at ON access_log(at DESC);
CREATE INDEX IF NOT EXISTS access_log_official ON access_log(official_id, action);

-- Ҳимоя аз тахмини парол (ин ҷадвал муваққатӣ аст ва ҳимоя намешавад)
-- Сессияҳое, ки бо «Баромадан» баста шуданд (то тамом шудани муҳлаташон нигоҳ дошта мешаванд, баъд худкор тоза мешаванд)
CREATE TABLE IF NOT EXISTS session_revoked (ss TEXT PRIMARY KEY, until TIMESTAMPTZ NOT NULL);
CREATE INDEX IF NOT EXISTS session_revoked_until ON session_revoked(until);
CREATE TABLE IF NOT EXISTS login_guard (
  key          TEXT PRIMARY KEY,
  fails        INT NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ
);
-- Таърихи даромадҳои мактаб (кай, аз кадом IP ва дастгоҳ). Ҷадвали ёрирасон: барои ҳар мактаб танҳо 50 сатри охирин мемонад.
CREATE TABLE IF NOT EXISTS login_history (
  id        BIGSERIAL PRIMARY KEY,
  school_id INT NOT NULL REFERENCES schools(id),
  at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip        TEXT,
  agent     TEXT
);
CREATE INDEX IF NOT EXISTS login_history_school ON login_history(school_id, id DESC);
-- «Аз ҳама дастгоҳҳо баромадан»: сессияҳое, ки пеш аз ин вақт оғоз шудаанд, дигар кор намекунанд
ALTER TABLE schools ADD COLUMN IF NOT EXISTS sess_reset_at TIMESTAMPTZ;

-- Хабарҳо ва маҷлисҳои мактаб (дар сайти оммавии мактаб нишон дода мешаванд).
-- Нест карда намешаванд — мактаб онҳоро пинҳон мекунад (hidden) ва метавонад боз нишон диҳад.
CREATE TABLE IF NOT EXISTS news (
  id         SERIAL PRIMARY KEY,
  school_id  INT NOT NULL REFERENCES schools(id),
  kind       TEXT NOT NULL DEFAULT 'news' CHECK (kind IN ('news','meeting')),
  title      TEXT NOT NULL,
  body       TEXT,
  event_date TEXT CHECK (event_date IS NULL OR event_date ~ '^\d{4}-\d{2}-\d{2}$'),   -- санаи маҷлис
  event_time TEXT,                                                                     -- соат, масалан 14:30
  place      TEXT,                                                                     -- ҷойи маҷлис
  hidden     BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS news_school ON news(school_id, id DESC);

-- Чат байни мактабҳо: файлҳо (сурат, видео, ҳуҷҷат) ва паёмҳо. Нест карда намешаванд.
CREATE TABLE IF NOT EXISTS chat_files (
  id           BIGSERIAL PRIMARY KEY,
  owner_school INT NOT NULL REFERENCES schools(id),
  name         TEXT NOT NULL,
  type         TEXT NOT NULL,
  size         INT NOT NULL,
  data         BYTEA NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- сурат ва видео аллакай фишурдаанд: бе фишурдани дубора нигоҳ дошта мешаванд, то қисмҳои видео (Range) зуд хонда шаванд
ALTER TABLE chat_files ALTER COLUMN data SET STORAGE EXTERNAL;
-- Файлҳои калон: ҳаҷм маҳдуд нест. Файл қисм-қисм (ҳар қисм 4 МБ) дар chat_file_parts нигоҳ дошта мешавад,
-- то сервер ҳеҷ гоҳ тамоми файлро дар хотира нагирад. data = NULL ва chunk = андозаи қисм; done = бор шуда тамом шуд.
ALTER TABLE chat_files ALTER COLUMN data DROP NOT NULL;
ALTER TABLE chat_files ADD COLUMN IF NOT EXISTS chunk INT;
ALTER TABLE chat_files ADD COLUMN IF NOT EXISTS done BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE chat_files ADD COLUMN IF NOT EXISTS peer_school INT REFERENCES schools(id);
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'chat_files' AND column_name = 'size') = 'integer' THEN
    ALTER TABLE chat_files ALTER COLUMN size TYPE BIGINT;   -- файлҳои аз 2 ГБ калон
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS chat_file_parts (
  file_id BIGINT NOT NULL REFERENCES chat_files(id),
  n       INT NOT NULL CHECK (n >= 0),
  data    BYTEA NOT NULL,
  PRIMARY KEY (file_id, n)
);
ALTER TABLE chat_file_parts ALTER COLUMN data SET STORAGE EXTERNAL;
CREATE TABLE IF NOT EXISTS chat_messages (
  id           BIGSERIAL PRIMARY KEY,
  from_school  INT NOT NULL REFERENCES schools(id),
  to_school    INT NOT NULL REFERENCES schools(id),
  body         TEXT,
  file_id      BIGINT REFERENCES chat_files(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  delivered_at TIMESTAMPTZ,                    -- ✓✓ расид
  read_at      TIMESTAMPTZ,                    -- ✓✓ сабз — хонда шуд
  CHECK (body IS NOT NULL OR file_id IS NOT NULL),
  CHECK (from_school <> to_school)
);
CREATE INDEX IF NOT EXISTS chat_from ON chat_messages(from_school, id DESC);
CREATE INDEX IF NOT EXISTS chat_to ON chat_messages(to_school, id DESC);
CREATE INDEX IF NOT EXISTS chat_unread ON chat_messages(to_school, from_school) WHERE read_at IS NULL;
CREATE INDEX IF NOT EXISTS chat_undelivered ON chat_messages(to_school) WHERE delivered_at IS NULL;
-- охирин бор дар шабака (ҷадвали ёрирасон, ҳимоя намешавад)
CREATE TABLE IF NOT EXISTS chat_presence (
  school_id INT PRIMARY KEY REFERENCES schools(id),
  last_seen TIMESTAMPTZ NOT NULL
);

-- =====================================================================
-- ҲИМОЯИ АРХИВ: маълумот ҳеҷ гоҳ нест намешавад
-- =====================================================================

-- 1) Таърихи пурра: пеш аз ҳар тағйир нусхаи кӯҳнаи сатр нигоҳ дошта мешавад.
--    Агар касе маълумотро нодуруст иваз кунад, ҳолати пешинаро аз ин ҷо барқарор кардан мумкин аст.
CREATE TABLE IF NOT EXISTS history (
  id      BIGSERIAL PRIMARY KEY,
  tbl     TEXT NOT NULL,                       -- кадом ҷадвал
  row_id  BIGINT,                              -- кадом сатр
  old_row JSONB NOT NULL,                      -- ҳолати пеш аз тағйир
  at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS history_row ON history(tbl, row_id);

CREATE OR REPLACE FUNCTION keep_history() RETURNS trigger AS $$
-- Шакли рамзгузоришудаи парол ва рамзи амниятӣ дар таърих нигоҳ дошта намешавад (лозим нест ва набояд паҳн шавад)
DECLARE o JSONB := to_jsonb(OLD) - 'password_hash' - 'pin_hash';
BEGIN
  -- сурати бетағйирро такрор нигоҳ намедорем, то ҷой сарфа шавад
  IF o ? 'photo' AND (o -> 'photo') IS NOT DISTINCT FROM (to_jsonb(NEW) -> 'photo') THEN o := o - 'photo'; END IF;
  INSERT INTO history(tbl, row_id, old_row) VALUES (TG_TABLE_NAME, (o ->> 'id')::bigint, o);
  RETURN NEW;
END $$ LANGUAGE plpgsql;

-- 2) Нест кардан (DELETE), холӣ кардан (TRUNCATE) ва иваз кардани таърих манъ аст
CREATE OR REPLACE FUNCTION forbid_delete() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'Нест кардани маълумот манъ аст — ин архив аст'; END $$ LANGUAGE plpgsql;
-- Қисмҳои файли чат: танҳо қисмҳои бори нотамом (бекоршуда ё партофташуда) нест карда мешаванд;
-- файли фиристодашуда (done) мисли ҳамаи архив ҳимоя шудааст.
CREATE OR REPLACE FUNCTION forbid_delete_part() RETURNS trigger AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM chat_files WHERE id = OLD.file_id AND NOT done) THEN RETURN OLD; END IF;
  RAISE EXCEPTION 'Нест кардани маълумот манъ аст — ин архив аст';
END $$ LANGUAGE plpgsql;
CREATE OR REPLACE FUNCTION forbid_change() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'Иваз кардани таърих манъ аст — ин архив аст'; END $$ LANGUAGE plpgsql;

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['schools','students','enrollments','transfers','change_log','history','officials','access_log','news','chat_files','chat_file_parts','chat_messages'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I', t || '_nodelete', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE DELETE ON %I FOR EACH ROW EXECUTE FUNCTION %I()', t || '_nodelete', t,
      CASE WHEN t = 'chat_file_parts' THEN 'forbid_delete_part' ELSE 'forbid_delete' END);
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I', t || '_notruncate', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON %I FOR EACH STATEMENT EXECUTE FUNCTION forbid_delete()', t || '_notruncate', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['schools','students','enrollments','transfers','officials','news'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I', t || '_history', t);
    EXECUTE format('CREATE TRIGGER %I AFTER UPDATE ON %I FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION keep_history()', t || '_history', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['change_log','history','access_log'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I', t || '_noupdate', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION forbid_change()', t || '_noupdate', t);
  END LOOP;
END $$;
DROP TRIGGER IF EXISTS log_nodelete ON change_log;   -- номи кӯҳна

-- 3) Нест кардани ҷадвалҳо, сутунҳо ва схема, инчунин нест ё хомӯш кардани триггерҳои ҳимоя манъ аст.
--    Посбон дар схемаи алоҳидаи archive_guard аст, то бо «DROP SCHEMA public CASCADE» худаш нест нашавад.
--    Барои ин ҳуқуқи суперкорбар лозим аст (дар Neon — neon_superuser). Агар ҳуқуқ набошад, ин қадам
--    гузаронда мешавад ва ҳимояи 1–2 боз ҳам кор мекунад.
DO $outer$
BEGIN
  CREATE SCHEMA IF NOT EXISTS archive_guard;

  EXECUTE $f$
  CREATE OR REPLACE FUNCTION archive_guard.on_drop() RETURNS event_trigger AS $b$
  DECLARE r RECORD;
  BEGIN
    FOR r IN SELECT * FROM pg_event_trigger_dropped_objects() LOOP
      IF r.object_type = 'schema' AND r.object_identity IN ('public', 'archive_guard') THEN
        RAISE EXCEPTION 'АРХИВ: нест кардани схемаи % манъ аст', r.object_identity;
      END IF;
      IF r.schema_name = 'public' AND r.object_type IN ('table', 'table column')
         AND split_part(r.object_identity, '.', 2) IN ('schools','students','enrollments','transfers','change_log','history','officials','access_log','news','chat_files','chat_file_parts','chat_messages') THEN
        RAISE EXCEPTION 'АРХИВ: нест кардани ҷадвал ё сутун манъ аст (%)', r.object_identity;
      END IF;
      IF coalesce(current_setting('archive.migrating', true), '') <> 'on' AND (
           (r.object_type = 'trigger' AND r.object_identity ~ '_(nodelete|notruncate|history|noupdate) on public\.')
        OR (r.object_type = 'function' AND r.schema_name IN ('public', 'archive_guard')
            AND r.object_identity ~ '\.(forbid_delete|forbid_delete_part|forbid_change|keep_history|on_drop|on_alter)\(')) THEN
        RAISE EXCEPTION 'АРХИВ: ҳимояи база нест карда намешавад (%)', r.object_identity;
      END IF;
    END LOOP;
  END $b$ LANGUAGE plpgsql
  $f$;

  EXECUTE $f$
  CREATE OR REPLACE FUNCTION archive_guard.on_alter() RETURNS event_trigger AS $b$
  BEGIN
    IF coalesce(current_setting('archive.migrating', true), '') <> 'on' AND EXISTS (
       SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND t.tgname ~ '_(nodelete|notruncate|history|noupdate)$' AND t.tgenabled = 'D') THEN
      RAISE EXCEPTION 'АРХИВ: хомӯш кардани триггерҳои ҳимоя манъ аст';
    END IF;
  END $b$ LANGUAGE plpgsql
  $f$;

  DROP EVENT TRIGGER IF EXISTS archive_guard_drop;
  DROP EVENT TRIGGER IF EXISTS archive_guard_alter;
  CREATE EVENT TRIGGER archive_guard_drop  ON sql_drop        EXECUTE FUNCTION archive_guard.on_drop();
  CREATE EVENT TRIGGER archive_guard_alter ON ddl_command_end WHEN TAG IN ('ALTER TABLE') EXECUTE FUNCTION archive_guard.on_alter();
  DROP FUNCTION IF EXISTS public.archive_guard_drop();      -- версияи кӯҳна
  DROP FUNCTION IF EXISTS public.archive_guard_alter();
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'АРХИВ: ҳимояи DROP сохта нашуд (ҳуқуқи суперкорбар нест); ҳимояи DELETE/TRUNCATE кор мекунад';
END $outer$;

-- Ҷустуҷӯи тези хонанда бо ном/насаб/рақам дар панели маориф (pg_trgm; дар Neon ҳаст).
-- Агар васеъкунӣ дастрас набошад, ҷустуҷӯ бе индекс (каме сусттар) кор мекунад — сервер бе хато оғоз мешавад.
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
  EXECUTE $i$CREATE INDEX IF NOT EXISTS students_search ON students USING gin
    ((lower(familiya || ' ' || name || ' ' || coalesce(otch, '') || ' ' || name || ' ' || familiya || ' ' || code)) gin_trgm_ops)$i$;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'АРХИВ: индекси ҷустуҷӯ сохта нашуд (%) — ҷустуҷӯ бе индекс кор мекунад', SQLERRM;
END $$;
