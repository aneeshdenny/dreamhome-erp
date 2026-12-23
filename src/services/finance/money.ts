import { Prisma } from "@prisma/client";

export const D = Prisma.Decimal;
export type Money = Prisma.Decimal;
export class InvalidEntry extends Error {}

export function amount(value: unknown, zero = false) {
  const raw = String(value ?? "").trim();
  if (!/^\d{1,13}(\.\d{1,2})?$/.test(raw) || (!zero && new D(raw).isZero())) {
    throw new InvalidEntry(
      "Enter a valid " +
        (zero ? "non-negative" : "positive") +
        " amount with up to two decimal places.",
    );
  }
  return new D(raw);
}

export function sum(rows: { amount: Money }[]) {
  return rows.reduce((total, row) => total.plus(row.amount), new D(0));
}

// Only cross the React/JSON boundary after the ledger calculations are complete.
type Plain<T> = T extends Money
  ? number
  : T extends Date
    ? Date
    : T extends object
      ? { [K in keyof T]: Plain<T[K]> }
      : T;
export function plain<T>(value: T): Plain<T> {
  if (D.isDecimal(value)) return value.toNumber() as Plain<T>;
  if (Array.isArray(value)) return value.map(plain) as Plain<T>;
  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, plain(v)]),
    ) as Plain<T>;
  }
  return value as Plain<T>;
}

export function failure(error: unknown) {
  if (error instanceof InvalidEntry)
    return Response.json({ message: error.message }, { status: 400 });
  console.error(
    "Ledger write failed",
    error instanceof Error ? error.name : "Unexpected error",
  );
  return Response.json(
    { message: "Unable to save. Refresh and check the record." },
    { status: 500 },
  );
}
