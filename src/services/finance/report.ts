import { prisma } from "@/lib/prisma";
import { D, sum, type Money } from "./money";
import { balances, loanList } from "./loans";
import { readLedger } from "./service";

export type Filters = { from?: string | string[]; to?: string | string[] };
export type Period = { from: string; to: string };

function validDay(day: string) {
  if (!day) return true;
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(day + "T00:00:00Z");
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day
  );
}

export function periodOf({ from = "", to = "" }: Filters): Period | null {
  if (
    typeof from !== "string" ||
    typeof to !== "string" ||
    !validDay(from) ||
    !validDay(to) ||
    (to && from > to)
  )
    return null;
  return { from, to };
}

const localDay = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export const day = (date: Date) => localDay.format(date);
export const percent = (part: Money, total: Money) =>
  total.gt(0) ? part.mul(100).div(total).toDecimalPlaces(2).toNumber() : null;

export function dateBounds(period: Period) {
  const { from, to } = period;
  const start = from ? new Date(from + "T00:00:00+05:30") : undefined;
  const end = to
    ? new Date(new Date(to + "T00:00:00+05:30").getTime() + 86400000)
    : undefined;
  return { start, end };
}

export async function getReport(period: Period) {
  const { from, to } = period;
  const { start, end } = dateBounds(period);
  const within = (date: Date) =>
    (!start || date >= start) && (!end || date < end);
  const { project, all, expenses, ledger, loans, sources } =
    await prisma.$transaction(
      async (tx) => {
        const [project, all, expenses, ledger, loans, sources] =
          await Promise.all([
            tx.project.aggregate({ _sum: { budget: true } }),
            tx.expense.aggregate({
              where: { deletedAt: null },
              _sum: { amount: true },
            }),
            tx.expense.findMany({
              where: { deletedAt: null, createdAt: { gte: start, lt: end } },
              include: { category: true },
              orderBy: [{ createdAt: "desc" }, { id: "asc" }],
            }),
            readLedger(tx),
            loanList(undefined, tx),
            tx.fundingSource.findMany({
              include: {
                payments: {
                  where: {
                    deletedAt: null,
                    expense: { deletedAt: null },
                    paidAt: { gte: start, lt: end },
                  },
                  select: { amount: true },
                },
              },
              orderBy: { name: "asc" },
            }),
          ]);
        return { project, all, expenses, ledger, loans, sources };
      },
      { isolationLevel: "RepeatableRead" },
    );
  const budget = project._sum.budget;
  const spent = all._sum.amount ?? new D(0);
  const total = sum(expenses);
  const paid = expenses.reduce((s, e) => s.plus(e.paidAmount), new D(0));
  const categories = new Map<
    string,
    { id: string; name: string; amount: Money; paid: Money }
  >();
  const months = new Map<string, Money>();
  const paidByMonth = new Map<string, Money>();
  const items = expenses.map((e) => {
    const date = day(e.createdAt);
    const month = date.slice(0, 7);
    months.set(month, (months.get(month) ?? new D(0)).plus(e.amount));
    paidByMonth.set(
      month,
      (paidByMonth.get(month) ?? new D(0)).plus(e.paidAmount),
    );
    const id = e.categoryId ?? "none";
    const group = categories.get(id) ?? {
      id,
      name: e.category?.name ?? "Uncategorized",
      amount: new D(0),
      paid: new D(0),
    };
    group.amount = group.amount.plus(e.amount);
    group.paid = group.paid.plus(e.paidAmount);
    categories.set(id, group);
    return {
      id: e.id,
      date,
      name: e.title,
      category: group.name,
      categoryId: e.categoryId,
      amount: e.amount,
      paid: e.paidAmount,
      due: e.amount.minus(e.paidAmount),
    };
  });
  const people = new Map<
    string,
    { id: string; name: string; direct: Money; emi: Money; amount: Money }
  >();
  const contributions = ledger.rows.filter((r) => within(r.date));
  for (const row of contributions) {
    const id = row.person.id;
    const person = people.get(id) ?? {
      id,
      name: row.person.name,
      direct: new D(0),
      emi: new D(0),
      amount: new D(0),
    };
    const key = row.kind === "EMI" ? "emi" : "direct";
    person[key] = person[key].plus(row.amount);
    person.amount = person.amount.plus(row.amount);
    people.set(id, person);
  }
  const progress = loans.map((l) => {
    const b = balances(l);
    return {
      id: l.id,
      name: l.title,
      sanctioned: l.totalAmount,
      disbursed: l.disbursed,
      principal: b.pending ? null : b.principal,
      outstanding: b.outstanding,
      paid: sum(l.payments.filter((p) => within(p.paidAt))),
    };
  });
  return {
    period,
    label:
      from || to
        ? (from || "Beginning") + " to " + (to || "present")
        : "All dates",
    budget,
    spent,
    total,
    paid,
    due: total.minus(paid),
    items,
    pending: ledger.pending.filter((c) => within(c.paidAt) && c.matches.length)
      .length,
    monthly: Array.from(months, ([name, amount]) => ({
      name,
      amount,
      paid: paidByMonth.get(name) ?? new D(0),
    })).reverse(),
    categories: [...categories.values()].sort((a, b) => b.amount.cmp(a.amount)),
    contributors: [...people.values()].sort((a, b) => b.amount.cmp(a.amount)),
    contributed: sum(contributions),
    contributions,
    progress,
    outstanding: progress.some((p) => p.outstanding === null)
      ? null
      : progress.reduce((s, p) => s.plus(p.outstanding!), new D(0)),
    sanctioned: progress.reduce((s, p) => s.plus(p.sanctioned), new D(0)),
    sources: sources
      .filter((s) => s.payments.length)
      .map((s) => ({
        id: s.id,
        name: s.name,
        type: s.type === "HOME_LOAN" ? "Home loan" : "Contributor",
        amount: sum(s.payments),
      })),
  };
}
export type Report = Awaited<ReturnType<typeof getReport>>;
