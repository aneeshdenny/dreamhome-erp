import { T } from "@/components/mobile/language";
import Link from "next/link";
import { dueWindow } from "@/lib/tracking";
import { prisma } from "@/lib/prisma";
import { formatCurrency } from "@/lib/formatters";
import { D } from "@/services/finance/money";

export async function DueReminders() {
  const { start, end } = dueWindow();
  const bills = await prisma.expense.findMany({
    where: { deletedAt: null, dueDate: { lte: end }, dueAmount: { gt: 0 } },
    select: { dueDate: true, dueAmount: true },
  });
  const overdue = bills.filter((b) => b.dueDate! < start);
  const upcoming = bills.filter((b) => b.dueDate! >= start);
  const total = (list: typeof bills) =>
    formatCurrency(list.reduce((s, b) => s.plus(b.dueAmount!), new D(0)));
  if (!bills.length) return null;
  return (
    <aside
      aria-label="Payment reminders"
      className="flex flex-wrap gap-3 text-sm font-medium"
    >
      {!!overdue.length && (
        <Link
          href="/expenses?status=overdue&sort=due"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-800"
        >
          {overdue.length} <T text="overdue ·" /> {total(overdue)} →
        </Link>
      )}
      {!!upcoming.length && (
        <Link
          href="/expenses?status=soon&sort=due"
          className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900"
        >
          {upcoming.length} <T text="due today or within 7 days ·" />{" "}
          {total(upcoming)} →
        </Link>
      )}
    </aside>
  );
}
