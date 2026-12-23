import { AsyncLocalStorage } from "node:async_hooks";
import { PrismaClient, type Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
// Prisma can dispatch sibling relation reads concurrently even for a single
// findMany. The pool can run parallel queries, but a transaction has one pg
// connection. Queue only its statements and keep independent requests parallel.
class TransactionPool extends PrismaPg {
  override async connect() {
    const pool = await super.connect();
    const begin = pool.startTransaction.bind(pool);
    pool.startTransaction = async (isolation) => {
      const tx = await begin(isolation);
      const read = tx.queryRaw.bind(tx);
      const write = tx.executeRaw.bind(tx);
      let idle = Promise.resolve();
      function enqueue<T>(operation: () => Promise<T>) {
        const result = idle.then(operation);
        // Return the original failure to Prisma. Rollback still needs the connection.
        idle = result.then(
          () => undefined,
          () => undefined,
        );
        return result;
      }
      tx.queryRaw = (query) => enqueue(() => read(query));
      tx.executeRaw = (query) => enqueue(() => write(query));
      return tx;
    };
    return pool;
  }
}

const shared = globalThis as typeof globalThis & {
  dreamDb?: PrismaClient;
  dreamTx?: AsyncLocalStorage<Prisma.TransactionClient>;
};
export const db = (shared.dreamDb ??= new PrismaClient({
  adapter: new TransactionPool({
    connectionString: process.env.DATABASE_URL!,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
  }),
}));
export const transaction = (shared.dreamTx ??=
  new AsyncLocalStorage<Prisma.TransactionClient>());
// Route writes and their audit entry commit together. Service transaction
// callbacks and batches join the surrounding transaction when present.
export const prisma = new Proxy(db, {
  get(target, key) {
    const tx = transaction.getStore();
    if (!tx) return Reflect.get(target, key);
    if (key === "$transaction")
      return async (work: unknown) => {
        if (typeof work === "function") return work(tx);
        // A transaction owns one pg client. Await each lazy Prisma query in order.
        const results = [];
        for (const query of work as Promise<unknown>[])
          results.push(await query);
        return results;
      };
    return Reflect.get(tx, key);
  },
});
