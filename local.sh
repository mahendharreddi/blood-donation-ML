#!/bin/bash
set -e
cd "$(dirname "$0")"
umask 077
mkdir -p .local
bin=$(echo frontend/node_modules/@embedded-postgres/*/native/bin)
export PATH="$PWD/.venv/bin:$PATH"
test -f .local/key || python -c 'import secrets;print(secrets.token_hex(48))' > .local/key
export JWT_SECRET=$(cat .local/key)
sock=$(mktemp -d /tmp/donor.XXXXXXXX)
export DATABASE_URL="dbname=postgres user=postgres host=$sock"
test -f .local/db/PG_VERSION || "$bin/initdb" -D .local/db -U postgres -A trust -E UTF8 --locale=C
"$bin/pg_ctl" -D .local/db -l "$PWD/.local/server.log" -o "-k $sock -h ''" start
trap '"$bin/pg_ctl" -D .local/db stop; rmdir "$sock"' EXIT
if [[ "$1" == migrate ]]; then
 python -c 'from backend.main import db,root; c=db(); c.execute((root/"database/migrations/001_accounts.sql").read_text()); c.commit(); print(c.execute("SELECT count(*) FROM accounts JOIN organizations USING(id)").fetchone()); c.close()'
elif [[ "$1" == test ]]; then
 python -m pytest backend/tests -q
else
 if [[ "$1" == reset-admin ]]; then
   python reset_admin.py
 else
   python backend/main.py
 fi
 python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
fi
