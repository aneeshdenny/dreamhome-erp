import { AsyncLocalStorage } from "node:async_hooks";
import { PrismaClient, type Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
const shared = globalThis as typeof globalThis & {
  dreamDb?: PrismaClient;
  dreamTx?: AsyncLocalStorage<Prisma.TransactionClient>;
};
export const db = (shared.dreamDb ??= new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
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
      return (work: unknown) =>
        typeof work === "function"
          ? work(tx)
          : Promise.all(work as Promise<unknown>[]);
    return Reflect.get(tx, key);
  },
});
