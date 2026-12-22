# Dreamhome ERP

Dreamhome ERP tracks the finances of a home construction project. The dashboard shows the project budget, expenses, loans, and contributions. Use the individual pages to record expenses and payments, review funding sources, and track loan repayments.

## Run locally

Use Node.js 22.12 or later in the 22.x series, npm, and a dedicated PostgreSQL development database. The app uses Next.js 16, React 19, Tailwind CSS 4, and Prisma 7.

1. Run `npm ci` from the repository root.
2. Create a local `.env` file with a connection string for your empty database. Replace the example credentials and database name. Keep this file out of Git.

   ```dotenv
   DATABASE_URL="postgresql://user:password@localhost:5432/dreamhome"
   ```

3. Generate the Prisma client, apply the committed migrations, and start the server.

   ```sh
   npx prisma generate
   npx prisma migrate deploy
   npm run dev
   ```

4. Open [the dashboard](http://localhost:3000). For a fresh database, create a project and expense categories in Settings. Add funding sources, then record payments from the expense details dialog.

## Financial records

### Expenses and construction

Run `npx prisma migrate deploy` and `npx prisma generate` before starting the updated application. Back up your database before upgrading. The tracking migration leaves earlier bills, payments and repayments unassigned until edited.

- Open **Vendors & stages** to add and edit supplier or contractor contact details, trade, stage status and stage budget. Each entry shows billed, paid and outstanding amounts and links to its expenses.
- Assign a vendor, stage and optional due date while adding or editing an expense. The dashboard and expenses page show in-app reminders for overdue balances and bills due today through the next seven calendar days in IST. No email or SMS is sent.
- Search titles, notes, vendors, stages, categories, receipt names and payment references. Combine recorded-date, payment, attachment and assignment filters. Sorting and pagination use 15 expenses per page.
- Open a saved expense to attach, download or remove PDF, PNG and JPEG receipts up to 5 MiB each. PostgreSQL stores attachment bytes. Deleting an expense deletes its receipts. Use only trusted files. File type checks do not scan for malware. The application has no login yet, so keep it on a trusted network.
- For expense payments and loan repayments choose cash, UPI, bank transfer, card, cheque or other. Only record a transaction reference, never payment credentials.

### Loans and family contributions

1. Before upgrading an existing installation, back up PostgreSQL and pause writes. Run `npx prisma migrate deploy`, `npx prisma generate` and rebuild before resuming. Money columns convert to decimal rupees with two places. Check the rounded balances against your records.
2. In Loans, record the sanctioned amount and cumulative disbursement. For existing loans, confirm the disbursement first. Link each home loan funding source to its loan. Linking counts the source’s existing payments against available funds. A linked source cannot be reassigned.
3. Choose the payer for each EMI and enter the interest from the lender statement, including zero for a principal-only payment. Principal equals the repayment less interest. Allocate older payments before entering new ones. Outstanding principal stays pending until the disbursement and earlier splits are known.
4. Available funds equal disbursements less loan-funded expenses. Repayments reduce outstanding principal without replenishing available funds. Contribution totals include direct spending and the full EMI, excluding purchases made with borrowed funds.
5. Contributions shows legacy entries alongside current payments. Each legacy entry can be imported once. Importing uses recorded paid balances first. If the same person, expense and amount appear on a pre-upgrade payment, the legacy entry is held out of totals pending review. Confirm the matching payment or import it as distinct. Original legacy rows remain for reference.
6. Contributor funding sources reuse a unique case-insensitive name match at creation. Use distinct names for different people. Renaming a funding source changes its label only. A source with payments cannot change type.

### Integration check

After `npm run build`, run `bash tests/finance.sh` with PostgreSQL tools and OpenSSL on PATH. The test creates a disposable database, upgrades legacy fixtures, and checks the production server on loopback ports 59191 and 3192. It does not seed the configured database.

### Dashboard and reports

Use the dashboard for budget utilization, spending in the last 12 active months, category and contributor shares, current loan progress, and outstanding bills. Detailed reports include all active months, the expense ledger and breakdowns by source and payer.

Select either or both dates and choose **Apply dates**. Both endpoints are inclusive in Indian Standard Time. Expenses use their creation date and show the amount paid to date. Contributions, repayments and funding use their payment dates. Budget utilization and principal balances always reflect the full project history.

Choose **PDF** or **Excel** on either page to download the applied report. Excel includes nine worksheets with numeric INR amounts. The dashboard and report use all projects. Keep the app on a trusted network until access controls are implemented.

The integration check also tests date boundaries, invalid ranges, PDF downloads and workbook contents.

- Settings, loan entry and new expenses use the earliest project. Dashboard and reports summarize all projects. Use a single project per database for consistent reporting.

## Sample data

**Use a disposable database only.** The seed script deletes existing project and financial records before inserting examples. Check DATABASE_URL before running `npx prisma db seed`.

## Development

Routes and API handlers live in `src/app`. Shared UI lives in `src/components`, business logic in `src/services`, and database definitions and migrations in `prisma`.

Run `npm run lint` and `npx tsc --noEmit` to check changes. Use `npm run build` to build the application and `npm start` to serve a successful build.
