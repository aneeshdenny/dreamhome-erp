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

4. Open [the dashboard](http://localhost:3000). Keep port 3000 available because the dashboard calls the API at that address.

## Sample data

**Use a disposable database only.** The seed script deletes existing project and financial records before inserting examples. Check DATABASE_URL before running `npx prisma db seed`.

## Development

Routes and API handlers live in `src/app`. Shared UI lives in `src/components`, business logic in `src/services`, and database definitions and migrations in `prisma`.

Run `npm run lint` and `npx tsc --noEmit` to check changes. Use `npm run build` to build the application and `npm start` to serve a successful build.
