import { D, sum, type Money } from "@/services/finance/money";
import { FinancePage, Ledger, Panel, Totals } from "@/components/finance";
import { formatCurrency as money } from "@/lib/formatters";
import { prisma } from "@/lib/prisma";
import { summary } from "@/services/finance/service";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const [overview, expenses, payments] = await Promise.all([
    summary(),
    prisma.expense.findMany({
      include: { category: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.fundingSource.findMany({
      include: { payments: { select: { amount: true } } },
      orderBy: { name: "asc" },
    }),
  ]);
  const byCategory = new Map<
    string,
    { name: string; amount: Money; paid: Money }
  >();
  for (const expense of expenses) {
    const key = expense.categoryId ?? "other";
    const group = byCategory.get(key) ?? {
      name: expense.category?.name ?? "Uncategorized",
      amount: new D(0),
      paid: new D(0),
    };
    group.amount = group.amount.plus(expense.amount);
    group.paid = group.paid.plus(expense.paidAmount);
    byCategory.set(key, group);
  }
  const outstanding = expenses.filter((e) => e.amount.gt(e.paidAmount));
  return (
    <FinancePage
      title="Reports"
      intro="All projects · Budget remaining includes expenses that are still unpaid."
    >
      <Totals
        values={{
          "Budget remaining": overview.totalBudget.minus(
            overview.totalExpenses,
          ),
          "Paid toward expenses": expenses.reduce(
            (sum, e) => sum.plus(e.paidAmount),
            new D(0),
          ),
          Outstanding: outstanding.reduce(
            (sum, e) => sum.plus(e.amount).minus(e.paidAmount),
            new D(0),
          ),
        }}
      />
      <Panel title="Spending by category">
        <Ledger
          labels={["Category", "Expenses", "Paid", "Due"]}
          rows={Array.from(byCategory, ([id, g]) => ({
            id,
            cells: [
              g.name,
              money(g.amount),
              money(g.paid),
              money(g.amount.minus(g.paid)),
            ],
          }))}
        />
      </Panel>
      <Panel title="Unpaid balances">
        <Ledger
          labels={["Expense", "Category", "Due"]}
          rows={outstanding.map((e) => ({
            id: e.id,
            cells: [
              e.title,
              e.category?.name ?? "Uncategorized",
              money(e.amount.minus(e.paidAmount)),
            ],
          }))}
        />
      </Panel>
      <Panel title="Payments by funding source">
        <p className="text-sm text-zinc-500">
          Only payments linked to funding sources appear here. Earlier balances
          and legacy contributions are excluded.
        </p>
        <Ledger
          labels={["Source", "Type", "Paid"]}
          rows={payments.map((s) => ({
            id: s.id,
            cells: [
              s.name,
              s.type === "HOME_LOAN" ? "Home loan" : "Contributor",
              money(sum(s.payments)),
            ],
          }))}
        />
      </Panel>
    </FinancePage>
  );
}
