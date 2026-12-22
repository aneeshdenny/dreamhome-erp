import type { Attendance, StockMove, WagePayment } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { D, InvalidEntry, type Money } from "../finance/money";

export function earnings(a: Pick<Attendance, "shift" | "dailyRate" | "extra">) {
  if (a.shift === "ABSENT") return new D(0);
  return a.dailyRate
    .div(a.shift === "HALF" ? 2 : 1)
    .toDP(2)
    .plus(a.extra);
}
export function payroll(shifts: Attendance[], payments: WagePayment[]) {
  const earned = shifts.reduce((s, a) => s.plus(earnings(a)), new D(0));
  const paid = payments.reduce((s, p) => s.plus(p.amount), new D(0));
  return { earned, paid, due: earned.minus(paid) };
}
export function inventory(moves: StockMove[]) {
  let received = new D(0),
    used = new D(0);
  for (const m of moves) {
    if (m.direction === "RECEIVED") received = received.plus(m.quantity);
    else used = used.plus(m.quantity);
  }
  return { received, used, onHand: received.minus(used) };
}

// Validate every day, including after backdated changes, corrections and restores.
// Receipts and earnings are available before consumption/payments on the same day.
function checkDailyBalance(
  rows: { date: Date; change: Money }[],
  message: string,
) {
  const days = new Map<number, Money>();
  for (const { date, change } of rows) {
    const key = date.getTime();
    days.set(key, (days.get(key) ?? new D(0)).plus(change));
  }
  let balance = new D(0);
  for (const [key, delta] of [...days].sort(([a], [b]) => a - b)) {
    balance = balance.plus(delta);
    if (balance.lt(0))
      throw new InvalidEntry(
        message + " on " + new Date(key).toISOString().slice(0, 10) + ".",
      );
  }
}
export async function checkInventory(materialId: string) {
  const moves = await prisma.stockMove.findMany({
    where: { materialId, archivedAt: null },
  });
  checkDailyBalance(
    moves.map((m) => ({
      date: m.date,
      change: m.direction === "RECEIVED" ? m.quantity : m.quantity.neg(),
    })),
    "Insufficient stock",
  );
}
export async function checkPayroll(workerId: string) {
  const where = { workerId, archivedAt: null };
  const shifts = await prisma.attendance.findMany({ where });
  const payments = await prisma.wagePayment.findMany({ where });
  checkDailyBalance(
    [
      ...shifts.map((a) => ({ date: a.date, change: earnings(a) })),
      ...payments.map((p) => ({ date: p.date, change: p.amount.neg() })),
    ],
    "Payment exceeds earned wages",
  );
}
