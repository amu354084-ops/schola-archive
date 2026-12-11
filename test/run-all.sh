#!/usr/bin/env bash
# Санҷиши пурраи АРХИВ бо PostgreSQL-и воқеӣ (ҳамон тавр, ки дар GitHub Actions иҷро мешавад).
# Лозим: node 20.12+, psql ва корбари PostgreSQL бо ҳуқуқи сохтани база.
# Тағйирёбандаҳо: PGHOST PGPORT PGUSER PGPASSWORD (стандартӣ барои psql). Порти сервер: 3123.
set -u
T=$(cd "$(dirname "$0")" && pwd); ROOT=$(dirname "$T")
export TEST_OUT=${TEST_OUT:-$(mktemp -d)} PGHOST=${PGHOST:-127.0.0.1} PGPORT=${PGPORT:-5432} PGUSER=${PGUSER:-postgres}
DBU="postgresql://${PGUSER}${PGPASSWORD:+:$PGPASSWORD}@${PGHOST}:${PGPORT}"
LOG=$TEST_OUT/server.log; FAIL=0; PASS=0
stop() { # серверро хомӯш мекунад ва то озод шудани порт интизор мешавад
  [ -n "${SRV:-}" ] && kill "$SRV" 2>/dev/null; wait "${SRV:-}" 2>/dev/null; SRV=
  for i in $(seq 1 40); do curl -fs http://localhost:3123/healthz >/dev/null 2>&1 || return 0; sleep 0.25; done
  echo "Порти 3123 банд аст — сервери дигар кор мекунад"; exit 1; }
start() { # $1 = база, баъд тағйирёбандаҳои иловагӣ
  stop; local db=$1; shift
  (cd "$ROOT" && exec env "$@" DATABASE_URL="$DBU/$db" PORT=3123 node server.js >>"$LOG" 2>&1) & SRV=$!
  for i in $(seq 1 60); do kill -0 "$SRV" 2>/dev/null || break; curl -fs http://localhost:3123/healthz >/dev/null 2>&1 && return 0; sleep 0.5; done
  echo "Сервер оғоз нашуд:"; tail -30 "$LOG"; exit 1
}
fresh() { psql -X -q -d postgres -c "DROP DATABASE IF EXISTS $1" && psql -X -q -d postgres -c "CREATE DATABASE $1"; }
suite() { # $1 = ном, баъд файл ва аргументҳо
  local name=$1; shift; local out; out=$(node "$T/$@" 2>&1)
  if echo "$out" | tail -1 | grep -q "ALL PASSED" && ! echo "$out" | grep -q "^✘"; then echo "✔ $name"; PASS=$((PASS+1));
  else echo "✘ $name"; echo "$out" | grep -E "^✘|FAILED|Error" | head -20; FAIL=$((FAIL+1)); fi
}
trap stop EXIT
# 0) Ҳамаи файлҳои JavaScript бояд бе хатои навишт бошанд (сервер ва браузер)
SYN=0; for f in "$ROOT"/server.js "$ROOT"/lib/*.js "$ROOT"/public/js/*.js; do node --check "$f" 2>/dev/null || { echo "✘ Хатои навишт: $f"; SYN=1; }; done
if [ "$SYN" -eq 0 ]; then echo "✔ Навишти ҳамаи файлҳои JavaScript"; PASS=$((PASS+1)); else FAIL=$((FAIL+1)); fi
stop
fresh schola_archive
start schola_archive
suite "Мактабҳо: сабти ном, хонандагон, интиқол, хатм" e2e.mjs 1
suite "Хатогиҳои пешина ва ҳимоя" e2e3.mjs
suite "Суроға ва омор" e2e2.mjs
start schola_archive ADMIN_LOGIN=vazorat ADMIN_PASSWORD=Vazorat-2026 ADMIN_NAME="Маъмури вазорат"
suite "Маълумот пас аз аз нав оғоз кардани сервер" e2e.mjs 2
suite "Панели маориф" e2e-m.mjs
suite "Амният ва маҳдудиятҳо" e2e4.mjs
suite "Хатми синфи 9" e2e5.mjs
suite "Бозгашт, бекор кардани хатм, санҷишҳои сана" e2e6.mjs
suite "Хабарҳо ва маҷлисҳо" e2e8.mjs
suite "Воридот аз Excel, нишона ва манифест" e2e9.mjs
suite "Чат байни мактабҳо" e2e10.mjs
suite "Рамзи амниятӣ, «Ҳисоби ман», ҳисобҳо барои ҳамаи минтақаҳо" e2e11.mjs
suite "Даромад танҳо бо парол; сессия: баромад, бефаъолиятӣ, 12 соат" e2e12.mjs
start schola_archive ADMIN_LOGIN=vazorat ADMIN_PASSWORD=Reset-Admin-2026 ADMIN_RESET_PASSWORD=1
suite "Барқарор кардани ҳисоби вазорат (ADMIN_RESET_PASSWORD)" e2e13.mjs
fresh schola_rn
start schola_rn
suite "Мактаб номи худро ислоҳ мекунад" e2e7.mjs
stop
echo; echo "Натиҷа: $PASS гузашт, $FAIL ноком"
if grep -qiE "unhandledRejection|TypeError|ReferenceError" "$LOG"; then echo "Дар сабти сервер хатои JavaScript ҳаст:"; grep -iE "unhandledRejection|TypeError|ReferenceError" "$LOG" | head; FAIL=$((FAIL+1)); fi
[ "$FAIL" -eq 0 ]
