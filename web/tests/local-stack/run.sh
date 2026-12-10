#!/bin/sh
# Supabase 없이 로컬에서 전체 흐름을 검증한다: Postgres + PostgREST + 인증 흉내 + Next 프로덕션 빌드 + Playwright
# 필요: postgresql 16, postgrest 바이너리(PATH 또는 이 폴더), chromium/playwright
set -e
HERE=$(cd "$(dirname "$0")" && pwd); WEB=$(cd "$HERE/../.." && pwd)
pkill -f "postgrest $HERE/pgrst.conf" 2>/dev/null || true
sh "$WEB/supabase/tests/reset_local.sh" moot
python3 "$WEB/supabase/tests/run_db_tests.py" moot | tail -1
sh "$WEB/supabase/tests/reset_local.sh" moot
POSTGREST=$(command -v postgrest || echo "$HERE/postgrest")
nohup "$POSTGREST" "$HERE/pgrst.conf" > /tmp/moot-pgrst.log 2>&1 &
nohup node "$HERE/gateway.js" > /tmp/moot-gw.log 2>&1 &
ANON=$(cd "$HERE" && node -e "console.log(require('./gateway.js').sign({role:'anon',exp:Math.floor(Date.now()/1000)+86400}))")
cd "$WEB"
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$ANON npx next build > /tmp/moot-build.log
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$ANON nohup npx next start -p 3100 > /tmp/moot-next.log 2>&1 &
sleep 4
cd "$HERE" && node e2e.js
