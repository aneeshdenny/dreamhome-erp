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

- Contributions groups payments from contributor funding sources by name and includes older contribution records. Record each payment only once. A home loan funding source is excluded from family contributions.
- Loans tracks principal, rate, EMI and payments by payer. Total repayments include any interest paid and do not determine outstanding principal. Loan records are separate from funding sources.
- Reports shows budget remaining after all expenses, unpaid balances, category totals and payments linked to funding sources.
- Settings, loan entry and new expenses use the earliest project. Dashboard and reports summarize all projects. Use a single project per database for consistent reporting.

## Sample data

**Use a disposable database only.** The seed script deletes existing project and financial records before inserting examples. Check DATABASE_URL before running `npx prisma db seed`.

## Development

Routes and API handlers live in `src/app`. Shared UI lives in `src/components`, business logic in `src/services`, and database definitions and migrations in `prisma`.

Run `npm run lint` and `npx tsc --noEmit` to check changes. Use `npm run build` to build the application and `npm start` to serve a successful build.
