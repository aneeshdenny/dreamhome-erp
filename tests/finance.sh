#!/usr/bin/env bash
# Run from the project root after npm run build. Uses a fresh local PostgreSQL cluster.
set -euo pipefail
# Override local provider settings. This suite only uses loopback and test transports.
export APP_ORIGIN=http://127.0.0.1:3192 AUTOMATION_SEND=0 DISABLE_WEB_PUSH=1 RUN_BACKGROUND_JOBS=0
export SMTP_HOST="" SMTP_FROM="" SMTP_USER="" SMTP_PASSWORD=""
export TWILIO_ACCOUNT_SID="" TWILIO_AUTH_TOKEN="" TWILIO_WHATSAPP_FROM="" TWILIO_CONTENT_SID=""
node_modules/.bin/tsx tests/planning-math.ts
data=$(mktemp -d /tmp/dreamhome-finance.XXXXXXXX)
export PGPASSWORD=$(openssl rand -hex 24)
initdb -D "$data" -U finance_test --auth-host=scram-sha-256 --auth-local=trust --pwfile=<(echo "$PGPASSWORD") >/dev/null
pg_ctl -D "$data" -o "-p 59191 -k $data -h 127.0.0.1" -l "$data/log" start
cleanup() {
  if [[ -n "${pid:-}" ]]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" || true
  fi
  pg_ctl -D "$data" stop
  if [[ "$data" == /tmp/dreamhome-finance.* ]]; then rm -rf -- "$data"; fi
}
trap cleanup EXIT
export DATABASE_URL="postgresql://finance_test:$PGPASSWORD@127.0.0.1:59191/postgres"
sql() { psql -Xq -h "$data" -p 59191 -U finance_test -d postgres -v ON_ERROR_STOP=1 "$@"; }
# Exercise the release deploy path separately from the legacy-upgrade fixture.
sql -c 'CREATE DATABASE seedcheck'
(
  export DATABASE_URL="${DATABASE_URL%/*}/seedcheck"
  node_modules/.bin/prisma migrate deploy >"$data/migrate.log" || { tail -18 "$data/migrate.log"; exit 1; }
  node_modules/.bin/prisma migrate status >/dev/null
  NODE_ENV=development node_modules/.bin/tsx prisma/seed.ts
  if NODE_ENV=development node_modules/.bin/tsx prisma/seed.ts >"$data/seed.log" 2>&1; then exit 1; fi
  grep -q "empty project database" "$data/seed.log"
  if NODE_ENV=production node_modules/.bin/tsx prisma/seed.ts >"$data/seed.log" 2>&1; then exit 1; fi
  grep -q "disabled in production" "$data/seed.log"
  test "$(psql -XAt -h "$data" -p 59191 -U finance_test -d seedcheck -c 'SELECT count(*) FROM "Expense"')" = 2
)
echo "PASS: clean migration deploy, seed protection and preserved data"
for file in prisma/migrations/20260*/migration.sql; do sql -f "$file"; done
sql <<'SQL'
INSERT INTO "Project" (id,name,budget) VALUES ('home','Demo',5000.25);
INSERT INTO "Person" VALUES ('alex','Alex');
INSERT INTO "Loan" (id,title,"totalAmount","projectId") VALUES ('loan','Mortgage',2500,'home');
INSERT INTO "LoanPayment" (id,amount,"loanId","personId") VALUES ('old',125,'loan','alex');
INSERT INTO "Expense" (id,title,amount,"paidAmount","projectId") VALUES
 ('one','Foundation',2000,150.30,'home'),('two','Roof',2000,0,'home');
INSERT INTO "Contribution" VALUES ('c1',100.10,now(),'one','alex'),('c2',50.20,now(),'one','alex');
INSERT INTO "FundingSource" (id,name,type,"projectId","updatedAt") VALUES
 ('family','Alex','CONTRIBUTOR','home',now()),('bank','Bank','HOME_LOAN','home',now());
INSERT INTO "ExpensePayment" (id,amount,"expenseId","fundingSourceId","updatedAt")
 VALUES ('direct',100.10,'one','family',now());
SQL
sql -f prisma/migrations/20261222090000_finance_precision/migration.sql
sql -f prisma/migrations/20261222110000_expense_tracking/migration.sql
sql -f prisma/migrations/20261222130000_security/migration.sql
sql -f prisma/migrations/20261222150000_planning/migration.sql
sql -f prisma/migrations/20261222170000_site/migration.sql
sql -f prisma/migrations/20261222190000_automation/migration.sql
sql -f prisma/migrations/20261222210000_mobile/migration.sql
export DISABLE_WEB_PUSH=1 VAPID_SUBJECT=https://example.test
read -r VAPID_PUBLIC_KEY VAPID_PRIVATE_KEY < <(node -e 'const pair=require("web-push").generateVAPIDKeys(); console.log(pair.publicKey,pair.privateKey)')
export VAPID_PUBLIC_KEY VAPID_PRIVATE_KEY
export ADMIN_EMAIL=admin@example.test ADMIN_PASSWORD=$(openssl rand -hex 20)
node_modules/.bin/tsx scripts/create-admin.ts
node scripts/start.mjs -H 127.0.0.1 -p 3192 >"$data/server.log" 2>&1 &
pid=$!
for i in {1..50}; do
  kill -0 "$pid"
  if grep -q 'DreamHome ready.' "$data/server.log"; then break; fi
  sleep .2
done
grep -q 'DreamHome ready.' "$data/server.log"
grep -q 'Scheduled jobs disabled' "$data/server.log"
node tests/production.mjs || { tail -20 "$data/server.log"; exit 1; }
node tests/finance.mjs || { tail -30 "$data/server.log"; exit 1; }
# Test the first and last millisecond of an Indian reporting day.
sql <<'SQL'
UPDATE "Expense" SET "createdAt"='2026-11-30 18:30:00' WHERE id='one';
UPDATE "Expense" SET "createdAt"='2026-12-01 18:30:00' WHERE id='two';
UPDATE "LoanPayment" SET "paidAt"='2026-12-01 18:29:59.999' WHERE id<>'old';
UPDATE "LoanPayment" SET "paidAt"='2026-11-30 18:29:59.999' WHERE id='old';
UPDATE "ExpensePayment" SET "paidAt"='2026-12-01 18:30:00';
SQL
node tests/reports.mjs || { tail -24 "$data/server.log"; exit 1; }
node tests/expenses.mjs || { tail -22 "$data/server.log"; exit 1; }

node tests/planning.mjs || { tail -25 "$data/server.log"; exit 1; }
node tests/site.mjs || { tail -32 "$data/server.log"; exit 1; }
node tests/security.mjs || { tail -22 "$data/server.log"; exit 1; }
node tests/automation.mjs || { tail -22 "$data/server.log"; exit 1; }
node_modules/.bin/tsx tests/automation-worker.ts
node tests/automation-reports.mjs || { tail -22 "$data/server.log"; exit 1; }
AUTOMATION_SEND=0 node --import tsx scripts/automate.ts
node tests/mobile.mjs || { tail -18 "$data/server.log"; exit 1; }
node_modules/.bin/tsx tests/mobile-push.ts
if [[ "${CHECK_BROWSER:-}" == 1 ]]; then node tests/mobile-browser.mjs; fi
if grep -q "DeprecationWarning" "$data/server.log"; then
  grep -A 3 "DeprecationWarning" "$data/server.log"
  exit 1
fi
ln -s "$PWD/public" "$data/web-alias"
if BACKUP_DIR="$data/web-alias" node scripts/backup.mjs >"$data/path-test.log" 2>&1; then exit 1; fi
grep -q "Choose private backup storage" "$data/path-test.log"
export BACKUP_DIR="$data/backup-test"
node scripts/backup.mjs --scheduled
node scripts/backup.mjs --scheduled
dumps=("$BACKUP_DIR"/*/*.dump)
test "${#dumps[@]}" -eq 1
sql -c 'CREATE DATABASE restored'
pg_restore -e -h "$data" -p 59191 -U finance_test -d restored "${dumps[0]}"
for table in Receipt AuditLog Expense AppUser ProjectPlan Settlement ConstructionStage StageUpdate SiteLog SitePhoto Material StockMove Quotation Worker Attendance WagePayment CategoryRule RecurringRule Occurrence BankLine AutomationConfig Delivery ReportFile NoticeRead PushDevice; do
  query="SELECT count(*) FROM \"$table\""
  test "$(sql -Atc "$query")" = "$(psql -XAt -h "$data" -p 59191 -U finance_test -d restored -c "$query")"
done
echo "PASS: private backup storage, duplicate suppression and full PostgreSQL restore"

# Start one scheduler against disposable data and verify graceful shutdown.
kill "$pid"
wait "$pid"
pid=""
RUN_BACKGROUND_JOBS=1 BACKUP_DIR="$data/scheduled" node scripts/start.mjs -p 3192 >"$data/scheduler.log" 2>&1 &
pid=$!
for i in {1..100}; do
  kill -0 "$pid"
  if grep -q "Automation completed" "$data/scheduler.log" && grep -q "Backup saved" "$data/scheduler.log"; then break; fi
  sleep .2
done
grep -q "Scheduled jobs enabled" "$data/scheduler.log"
grep -q "Automation completed" "$data/scheduler.log"
grep -q "Backup saved" "$data/scheduler.log"
kill "$pid"
wait "$pid"
pid=""
echo "PASS: production launcher, scheduled jobs and graceful termination"
