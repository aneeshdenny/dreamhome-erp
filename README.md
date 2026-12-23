# Dreamhome ERP

Dreamhome ERP tracks the finances of a home construction project. The dashboard shows the project budget, expenses, loans, and contributions. Use the individual pages to record expenses and payments, review funding sources, and track loan repayments.

## Run locally

Use Node.js 24 (see `.nvmrc`), npm and a dedicated PostgreSQL database. The release checks use PostgreSQL 16. The app uses Next.js 16, React 19, Tailwind CSS 4, and Prisma 7.

1. Run `npm ci` from the repository root.
2. Copy `.env.example` to `.env` and supply the connection string for your empty database. Replace the example credentials and database name. Keep this file out of Git.

   ```dotenv
   DATABASE_URL="postgresql://user:password@localhost:5432/dreamhome"
   ```

3. Generate the Prisma client, apply the committed migrations, and start the server.

   ```sh
   npx prisma generate
   npx prisma migrate deploy
   # First installation only, in Bash
   read -r -p "Admin email: " ADMIN_EMAIL
   read -r -s -p "Admin password (12–128 characters): " ADMIN_PASSWORD
   echo
   ADMIN_EMAIL="$ADMIN_EMAIL" ADMIN_PASSWORD="$ADMIN_PASSWORD" npm run admin
   unset ADMIN_EMAIL ADMIN_PASSWORD
   npm run dev
   ```

4. Sign in at [DreamHome](http://localhost:3000). For a fresh database, create a project and expense categories in Settings. Add funding sources, then record payments from the expense details dialog.

## Production deployment

This is a long-running Node.js app. Use a dedicated PostgreSQL database per installation. Keep environment settings in the process environment or a private root `.env` shared by Next.js, Prisma and the background scripts. Use `.env.example` as a reference. Keep secrets and database dumps outside the web root and Git.

### Check a release

Run the following in a clean checkout as an unprivileged user with Node.js 24, npm, Bash, OpenSSL, Chrome and PostgreSQL client and server tools on PATH. The integration suite needs free loopback ports 3192 and 59191. It creates its own temporary databases and keeps outbound notifications simulated.

```sh
npm ci
npm audit --audit-level=high
CHECK_BROWSER=1 npm run verify
```

The verification command runs Prisma generation, strict ESLint checks, startup tests, TypeScript, a production build and the database suite. Chrome adds mobile layouts, service worker, installation checks and offline draft recovery. Run `npm run verify` without the browser flag when Chrome is unavailable.

### Configure and start

1. Build the release in its own directory with `npm ci` and `npm run build`. This also generates the Prisma client. Keep the build, runtime dependencies, Prisma files, public assets and scripts together. The bundled Geist and Malayalam fonts allow builds without requests to Google Fonts.
2. Set `APP_ORIGIN` to the exact HTTPS origin, such as `https://erp.example.org`, without a trailing slash. Keep the web listener on loopback behind a [reverse proxy](https://nextjs.org/docs/app/guides/self-hosting). Forward the public host and protocol, terminate TLS, rate-limit sign-in and disable shared caching for HTML and API responses. Buffer incoming requests and pass their content length. A 9 MiB proxy limit accommodates the 8 MiB photo limit and multipart framing. Login accepts 4 KiB and other JSON writes accept 128 KiB.
3. Mount private persistent storage for `BACKUP_DIR`. Run the scheduler on one instance. Set `RUN_BACKGROUND_JOBS=0` on additional instances or when scheduling both `npm run backup` and `npm run automate` externally. Monitor failures in the server logs.
4. Before upgrading, pause writes and background jobs, run `npm run backup` against the current database and verify the backup. Run `npm run db:deploy` once from the new release. On a fresh installation create the initial admin using the steps above.
5. Start under a process supervisor with `npm start`. It binds to `127.0.0.1` on `PORT` (default 3000). A container on a private network can use `npm start -- -H 0.0.0.0` with an HTTPS origin. Send SIGTERM when replacing a running instance and allow time for active jobs to finish.
6. Route traffic only after `curl -fsS http://127.0.0.1:3000/api/health` returns HTTP 200. The endpoint checks database connectivity and required schema fields, returning 503 if unavailable. The launcher waits up to one minute for readiness before starting jobs. Verify a sign-in, the dashboard and an export through the public HTTPS origin.

The app uses a [per-request script nonce](https://nextjs.org/docs/app/guides/content-security-policy) for rendered pages. Keep the response security headers intact at the proxy. If a rollout fails, stop the new release, keep writes paused and switch back to the previous build when the schema remains compatible. For incompatible migrations, restore the verified backup to a separate database and verify it before switching. Preserve the failed database for reconciliation.

## Access and recovery

For an existing deployment, stop writes and take a verified backup first. Apply the migrations, regenerate the client, bootstrap the first account as above and rebuild. The bootstrap command refuses to run once an account exists. Keep credentials out of version control. Use HTTPS and set APP_ORIGIN to the exact public origin without a trailing slash, for example `https://erp.example.org`. HTTP writes are accepted by default only on localhost and 127.0.0.1. Set request limits at the reverse proxy.

| Role | Access across all projects |
| --- | --- |
| Viewer | Read records, download receipts and export reports |
| Editor | Viewer access plus creating, editing and reconciling transactions and maintaining vendors, stages and funding sources |
| Admin | Editor access plus settings, categories, accounts, archive, recovery and audit history |

Admins can add accounts, change roles, disable accounts and reset passwords under **Administration**. Saving an account revokes its sessions. Keep another admin available for recovery. Sessions expire after eight hours. Login permits five attempts per email per 15-minute window. Mutating API clients must send the session cookie and matching Origin header.

Audit history records sign-in events, sign-outs and successful application writes by time, actor, method and target. It does not capture direct SQL edits or store a full snapshot of each change. Expenses, payments and receipts stay in PostgreSQL when archived. Restore a parent expense first. Restoring payments rechecks the current balance and linked loan limits.

## PostgreSQL backups

Install compatible PostgreSQL client tools on PATH. Use the same DATABASE_URL in the process environment or root .env for both Next and backup commands. Use a direct PostgreSQL connection. Set BACKUP_DIR to private persistent storage outside the checkout. By default the app uses .backups in the project directory. Treat dumps as sensitive, encrypt the storage and keep a separate off-site copy.

Run `npm run backup` for a manual dump. With `npm start`, the scheduler checks at startup and hourly, writing a dump when the last one is at least 24 hours old. It checks the archive listing before publishing and keeps the latest 14 dumps per database. Monitor server logs for failures. Development mode, direct Next launches and stopped servers have no scheduler. For those environments schedule `npm run backup` externally.

Test recovery on a separate empty database with `pg_restore --exit-on-error --no-owner -d dreamhome_restore /private/path/to/file.dump`. Verify balances, attachments and accounts before switching connections. Clear restored sessions with `DELETE FROM "Session"` on the restored database before bringing it online. The integration suite verifies backup creation, a full restore and access controls.

## Mobile app and personal settings

Use a production build (`npm run build` then `npm start`) to register the service worker. Sign in over HTTPS on a phone, or use localhost for development. Set `APP_ORIGIN` to the HTTPS address of the deployment. In **My profile**, choose a display name, avatar color, English or Malayalam, and a light, dark or system theme. Names and data stay as entered. Exports, outgoing reports and some validation messages use English.

- Use the install button in **My profile** where supported, or the browser’s **Add to Home Screen** action. See the [MDN installation guide](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable).
- Search pages and records using the search button, ⌘ K or Ctrl K. On the dashboard, select a month or category to inspect costs and open the matching expenses. Editors and admins can record an unpaid expense from any signed-in screen.
- Open **Notifications** to review due bills and EMIs, budget warnings and late stages. Read status belongs to the signed-in account. Administrators also see report and delivery updates.

### Offline access

On a trusted device, open **My profile → Offline access** while online. Set a separate passphrase of at least 12 characters. This saves one encrypted project snapshot per browser profile with totals, 20 recent expenses, up to 10 bills with due dates, and stage progress. The service worker caches public app files only. Open the app offline and unlock the copy. It locks when you leave the page or after five minutes of inactivity.

Editors and admins can save expense drafts while offline. Reconnect, sign in with the same account and project, review each draft and post it once. A retry with the same draft ID avoids duplicate bills. Refresh the snapshot online to pick up other changes.

The saved copy survives sign-out, including unsent drafts. Erase it on the device before handing it to anyone else. A forgotten passphrase, clearing site storage or losing the device can make unsent drafts unrecoverable. Database backups only include posted records.

### Web Push

Run `npm run push:setup` once before starting a local server. It writes a VAPID key pair to the ignored `.env` file and preserves an existing pair. For deployment, keep `VAPID_PRIVATE_KEY` secret, retain the matching `VAPID_PUBLIC_KEY` across releases and set `VAPID_SUBJECT` to an operator contact URL or mailto address. Restart the app after configuration.

Select **Enable push** in **My profile** and allow notifications on each supported device. The regular 15-minute automation check can send one reminder per device per day from 9 am India time when an account has unread items. The lock screen shows a generic prompt in the profile language. Open it to view the signed-in inbox. Disable push in the profile or sign out to remove the device registration. Set `DISABLE_WEB_PUSH=1` to suspend scheduled Web Push independently of email and WhatsApp.

After building, run `CHECK_BROWSER=1 bash tests/finance.sh` with Chrome installed for the mobile layout, installability, profile, search, chart, expense and offline checks. The integration suite uses a disposable database, temporary push keys and simulated push delivery.

## Financial planning

After backing up, install the locked dependencies with `npm ci`, then run `npx prisma migrate deploy`, `npx prisma generate` and `npm run build`. The planning migration adds new tables. It leaves existing financial figures and account roles unchanged.

Open **Planning** at `/planning`. Planning and its dashboard alerts cover the earliest project, like new expense entry. Figures use INR and Indian calendar months. All signed-in users can view plans and try scenarios. Admins can save shared planning assumptions, category budgets and contribution weights.

### Budget and forecast

- Set the project budget in **Settings**, category allocations under **Planning → Budget & forecast**, and stage budgets in **Construction**. The category and stage views regroup the same bills. Never add the two totals. Actual spending includes unpaid bills and excludes archived expenses.
- A blank budget leaves a group unmonitored. A zero budget flags any spending. The dashboard and Planning show the highest reached threshold of 75%, 90% or 100% on refresh. A projected overrun has a separate warning. Alerts are in-app only.
- Use **Try a cost estimate** for a private preview. To update the shared forecast open **Edit planning assumptions**. Enter unbilled costs or a completion percentage. Completion projects final cost before reserve as billed cost divided by the completed fraction. This assumes costs follow physical progress.
- Leaving both fields empty uses the sum of unused budgets on unfinished stages when all such stages have budgets. Otherwise it uses average monthly billing over up to three preceding calendar months since the first expense, including idle months. Current-month bills reduce the first month's estimate down to zero. Without usable history or estimates the page shows known costs and marks cash flow as partial.
- Contingency applies to future work only. Estimated construction cost equals all active bills plus future work and contingency. Still to pay includes unpaid bills and future work with contingency. Keep the remaining estimate and progress up to date as new bills arrive.

### Cash flow and EMIs

- Set a rolling 1–36 month horizon including this month, cash available today and expected inflow for each month, including the first. Defaults are six months and zero cash and inflow. Review these inputs each month. Optionally include unused disbursements on loans with active linked sources once, excluding them from cash on hand.
- Earlier and undated bills fall in the first month. Other unpaid balances fall in the due month. Bills outside the forecast window appear separately. Future work including contingency is split evenly to the paise. Closing cash carries forward. The largest negative month-end balance determines the peak gap. This cannot detect shortfalls within a month.
- Edit saved repayment terms in **Loans**. The projection subtracts posted repayments from each scheduled EMI. Missing terms are flagged. A known EMI without a confirmed balance or rate is provisioned through the horizon. Loans without an EMI contribute no projected instalments.
- **EMI calculator** uses a [fixed-rate monthly reducing balance](https://cug.axisbank.com/calculators/home-loan-emi-calculator) and rounds monthly interest and payments to paise. Scenario inputs stay in the browser. The last payment clears the remaining balance. Extra principal after a selected instalment can shorten the term. This estimate excludes lender fees, rate changes and daily accrual adjustments.

### Contribution settlement

The contribution ledger includes direct contributions and repayments, including interest. Loan-funded purchases and settlement transfers do not add to it. Active contributors with no payments are included. Each participant starts at weight 1. To set a 60/40 split use weights 3 and 2. A zero weight leaves a person's credit intact. Targets allocate leftover paise by largest remainder, then contributor ID. Saved weights apply to the full history.

Review suggested payments under **Planning → Settlement**. Resolve possible duplicate contributions first. Editors and admins can record full or partial transfers already made outside the app. This never initiates a payment. Net paid is the contribution total plus transfers sent less transfers received. Admins can void a mistaken record in **Transfer history** by expanding its status. Voids remain visible. Writes are audited.

## Construction management

Before upgrading an existing installation, back up the database, pause writes, run `npm ci`, `npx prisma migrate deploy`, `npx prisma generate` and `npm run build`, then restart with `npm start`. Keep PostgreSQL backups private. They include progress images, activity logs and wage history.

**Construction** uses the same active project as expense entry. Viewers can inspect the site records, including labour figures and photos. Editors and admins can enter work. Admins control quotation awards, archives and restores. Site writes use the same session, origin checks and audit history as expense writes. Operational records do not automatically post expenses or move funds. Enter each actual cost once in **Expenses**.

- **Timeline** plots planned start and finish dates, including both days, in a Gantt chart. Select a stage name to jump to its progress, expense totals, daily log and gallery. Leave both dates blank to keep an unscheduled stage. Enter a whole percentage. Zero is planned, 1–99 is in progress and 100 is complete. Existing in-progress stages retain unknown completion until measured. The average weights stages equally and is separate from the cost forecast in Planning. The stage budget forecast still uses the completion status.
- **Daily log** records work, weather, delays and next steps by day and optional stage. Filter by date or stage. Dates for completed activity use the Indian calendar day.
- **Materials** records receipts and usage in a fixed unit with up to three decimal places. Enter opening quantities as receipts. Stock at or below the reorder level gets a warning. The ledger checks that each day ends with nonnegative stock, even after backdated changes. Corrections use archive and restore.
- **Vendors** maintains supplier and contractor details. Use the contractor role to make a vendor available in **Quotations**. Compare quotes with the same stage and scope. The comparison ignores case and repeated spaces. Expired quotes stay visible but cannot win. Only one award is allowed for a scope within a stage. Reopen the award before editing, archiving or switching the winning quote.
- **Photos** accepts a single JPEG, PNG or WebP up to 8 MiB and 40 megapixels per upload. DreamHome rotates the photo, strips metadata and stores a JPEG copy up to 2,560 pixels on its longest side plus a thumbnail in PostgreSQL. Retain originals separately. Select an image to see the stored copy. Archived images are inaccessible until restored.
- **Labour** records one full day, half day or absence per worker per day, with optional overtime pay for days worked. Each entry snapshots the daily rate at entry. A half day rounds to the nearest paise. Wage payments track amounts already paid and cannot exceed earned wages as of any day. Inactive workers keep their histories and may still receive outstanding wages. To correct attendance, archive dependent payments first if necessary, correct the shift and restore the payments.

After a production build, `bash tests/finance.sh` exercises the site workflows alongside the finance and security suites in a disposable PostgreSQL cluster.

## Automation

The **Automation** page uses the earliest project for receipts, bills, EMIs and bank statements. Scheduled reports use the same all-project financial summary as Reports. Editors and admins can scan receipts. Other automation screens, settings, statement lines, delivery history and archived report files require an admin.

### Receipt scanner and categories

Select a PNG, JPEG or PDF up to 5 MiB. The server reads the first PDF page or runs Tesseract locally with a bundled English model. No OCR service key or runtime model download is needed. Keep the project scripts, Node dependencies and language data together in production. Only one scan per server process can run at a time.

Compare the original to the proposed title, total, receipt date and category. Saving creates an unpaid expense with the original attachment. The printed date goes into notes. The accounting date remains the creation date. Use **Read receipt** on a saved attachment to inspect its text without adding a bill.

Add keyword rules under **Receipt scanner**. The longest matching phrase wins, then a category name, then common construction terms such as cement or wiring. Rules apply to scanned text, ordinary expense titles and notes, and new recurring bills. Selecting a category manually takes precedence. Choose **Leave uncategorized** to opt out on an ordinary expense.

### Scheduled tasks

Run `npm start` after building. The production launcher checks tasks at startup and every 15 minutes while running. For development or an external scheduler, run `npm run automate` from the repository root. The web app and scheduler need the same database and server environment. Use the process environment or root `.env` for shared values. Dates use Asia/Kolkata.

- **Recurring bills & EMIs** creates weekly or monthly unpaid expenses and monthly instalments. The first and optional last dates are inclusive. Short months use the last day and preserve the original day for longer months. Each check catches up at most 60 dates per rule. Pause to stop new entries. Resume skips missed dates. Pause and replace a schedule to change the amount.
- **Loans** lets you associate a new repayment with a due EMI. You can also link an existing equal payment for that loan, unlink it, skip an instalment or reopen it. An EMI schedule never initiates a transfer or reduces principal by itself. Set a last date or pause the schedule when the loan ends.
- **Reminders** prepares one digest per enabled channel each day from 9 am, including overdue balances and the next 0–30 days. Clear a recipient to stop that channel. Email contains item details. WhatsApp contains the date, count and total. No digest is sent for an empty list.
- **Scheduled reports** saves a PDF or Excel file for the latest completed Monday–Sunday week or calendar month. The first check after enabling saves the most recent complete period. A file is kept once per period and format. A long outage skips older periods. Download those manually from **Reports**. Leave email blank for local downloads. Choose **Off** to stop new files. Stored files and statement rows are included in database backups.

### Optional delivery setup

Delivery defaults to off. Keep credentials in the server environment, outside Git. Configure the channels you use, confirm each recipient has opted in, and set `AUTOMATION_SEND=1` only when ready to send. Restart the production launcher after environment changes.

| Setting | Purpose |
| --- | --- |
| `SMTP_HOST`, `SMTP_FROM` | Mail server and sender address |
| `SMTP_PORT` | Defaults to 587 with STARTTLS. Use 465 for implicit TLS. Loopback tests support plain SMTP. |
| `SMTP_USER`, `SMTP_PASSWORD` | Credentials for authenticated SMTP |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` | Twilio credentials |
| `TWILIO_WHATSAPP_FROM` | WhatsApp sender in international format beginning with +, without a channel prefix |
| `TWILIO_CONTENT_SID` | Approved WhatsApp content template ID |

Configure a [Twilio content template](https://www.twilio.com/docs/content/send-templates-created-with-the-content-template-builder) with `{{1}}` for the through date, `{{2}}` for the item count and `{{3}}` for the INR total. Enter the recipient with the country code and leading + in **Reminders**.

A provider acceptance appears as **ACCEPTED**. It does not establish that the recipient read the message. Check the provider before retrying a failed attempt or one stuck in **SENDING** for over an hour. A retry queues the current report or today's digest with the current recipient for the next scheduler check. Jobs are claimed once per channel to avoid duplicate sends.

### Bank reconciliation

Import a UTF-8 CSV up to 1 MiB and 1,000 transactions. Use dates in YYYY-MM-DD or DD/MM/YYYY format. Include a description and an optional reference. The following example uses signed amounts. Only negative amounts are imported.

```csv
date,description,reference,amount
2026-01-15,Steel supplier,INV-23,-1250.50
2026-01-15,Deposit,REF-5,5000.00
```

Alternatively, replace `amount` with `debit` for positive withdrawals and optionally provide a separate `credit` column. Preview totals and samples before import. Reuse the same account label for repeat statements. Identical rows in one file are counted separately, and importing the same statement again skips them. Review overlapping statements if the bank changes a reference or description.

Only unreconciled expense payments and loan repayments with the same amount within seven days are suggested. Matching references rank first. Confirm each link or ignore unrelated entries. Use **Matched** to unmatch before editing or archiving a payment or its expense. Reconciliation leaves ledger balances unchanged.

## Financial records

### Expenses and construction

Run `npx prisma migrate deploy` and `npx prisma generate` before starting the updated application. Back up your database before upgrading. The tracking migration leaves earlier bills, payments and repayments unassigned until edited.

- Open **Construction** to add and edit supplier or contractor contact details, trade, stage status and stage budget. Each entry shows billed, paid and outstanding amounts and links to its expenses.
- Assign a vendor, stage and optional due date while adding or editing an expense. The dashboard and expenses page show in-app reminders for overdue balances and bills due today through the next seven calendar days in IST. No email or SMS is sent.
- Search titles, notes, vendors, stages, categories, receipt names and payment references. Combine recorded-date, payment, attachment and assignment filters. Sorting and pagination use 15 expenses per page.
- Open a saved expense to attach, download or remove PDF, PNG and JPEG receipts up to 5 MiB each. PostgreSQL stores attachment bytes. Archiving an expense hides its receipts until restored. Use only trusted files. File type checks do not scan for malware.
- For expense payments and loan repayments choose cash, UPI, bank transfer, card, cheque or other. Only record a transaction reference, never payment credentials.

### Loans and family contributions

1. Before upgrading an existing installation, back up PostgreSQL and pause writes. Run `npx prisma migrate deploy`, `npx prisma generate` and rebuild before resuming. Money columns convert to decimal rupees with two places. Check the rounded balances against your records.
2. In Loans, record the sanctioned amount and cumulative disbursement. For existing loans, confirm the disbursement first. Link each home loan funding source to its loan. Linking counts the source’s existing payments against available funds. A linked source cannot be reassigned.
3. Choose the payer for each EMI and enter the interest from the lender statement, including zero for a principal-only payment. Principal equals the repayment less interest. Allocate older payments before entering new ones. Outstanding principal stays pending until the disbursement and earlier splits are known.
4. Available funds equal disbursements less loan-funded expenses. Repayments reduce outstanding principal without replenishing available funds. Contribution totals include direct spending and the full EMI, excluding purchases made with borrowed funds.
5. Contributions shows legacy entries alongside current payments. Each legacy entry can be imported once. Importing uses recorded paid balances first. If the same person, expense and amount appear on a pre-upgrade payment, the legacy entry is held out of totals pending review. Confirm the matching payment or import it as distinct. Original legacy rows remain for reference.
6. Contributor funding sources reuse a unique case-insensitive name match at creation. Use distinct names for different people. Renaming a funding source changes its label only. A source with payments cannot change type.

### Integration check

After `npm run build`, run `bash tests/finance.sh` with PostgreSQL tools and OpenSSL on PATH. The test creates a disposable database, upgrades legacy fixtures, and checks the production server on loopback ports 59191 and 3192. It does not seed the configured database. Automation checks use local OCR, a loopback SMTP test server and simulated Twilio responses. The suite also restores a backup into a second disposable database.

### Dashboard and reports

Use the dashboard for budget utilization, spending in the last 12 active months, category and contributor shares, current loan progress, and outstanding bills. Detailed reports include all active months, the expense ledger and breakdowns by source and payer.

Select either or both dates and choose **Apply dates**. Both endpoints are inclusive in Indian Standard Time. Expenses use their creation date and show the amount paid to date. Contributions, repayments and funding use their payment dates. Budget utilization and principal balances always reflect the full project history.

Choose **PDF** or **Excel** on either page to download the applied report. Excel includes nine worksheets with numeric INR amounts. The dashboard and report use all projects.

The integration check also tests date boundaries, invalid ranges, PDF downloads and workbook contents.

- Settings, loan entry and new expenses use the earliest project. Dashboard and reports summarize all projects. Use a single project per database for consistent reporting.

## Sample data

Use `npx prisma db seed` with an empty development database. The sample project is created in one transaction. The script refuses to run in production or when a project, person or category already exists. It never clears existing records.

## Development

Routes and API handlers live in `src/app`. Shared UI lives in `src/components`, business logic in `src/services`, and database definitions and migrations in `prisma`.

Run `npm run lint` and `npm run typecheck` to check changes. Use `npm run build` to build the application and `npm start` to serve a successful build.
