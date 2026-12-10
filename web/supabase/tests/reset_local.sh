#!/bin/sh
# 로컬 Postgres 에 마이그레이션 + 개발용 샘플을 새로 적용한다. 사용: sh tests/reset_local.sh [dbname]
set -e
DB=${1:-moot}; HERE=$(cd "$(dirname "$0")/.." && pwd)
su postgres -c "psql -q -c 'drop database if exists $DB' -c 'create database $DB'"
for f in "$HERE/tests/local_auth_stub.sql" "$HERE"/migrations/*.sql "$HERE/seed.sql"; do
  su postgres -c "psql -q -X -v ON_ERROR_STOP=1 -d $DB -f '$f'"
done
