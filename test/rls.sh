#!/usr/bin/env bash
# No external connection string. No TCP listener. Socket inside a private directory.
set -euo pipefail
umask 077
cd "$(dirname "$0")"
dir=$(mktemp -d /tmp/nichiryu.XXXXXXXX)
cleanup() {
  if test -f "$dir/pg/postmaster.pid"; then
    pg_ctl -D "$dir/pg" -m fast -w stop >/dev/null || return 1
  fi
  if [[ "$dir" == /tmp/nichiryu.???????? ]]; then rm -rf -- "$dir"; fi
}
trap cleanup EXIT
unset PGHOST PGHOSTADDR PGDATABASE PGUSER PGSERVICE PGSERVICEFILE PGPASSWORD PGOPTIONS PGPORT
initdb -D "$dir/pg" -U postgres --locale=C -E UTF8 --auth-local=trust --auth-host=reject >/dev/null
pg_ctl -D "$dir/pg" -l "$dir/log" -o "-c listen_addresses='' -k $dir -p 55432" -w start >/dev/null
env -i PATH="$PATH" psql -X -q -v ON_ERROR_STOP=1 -h "$dir" -p 55432 -U postgres -d postgres -f rls.sql
echo "Recipient, identity, date, revocation and write checks passed"
