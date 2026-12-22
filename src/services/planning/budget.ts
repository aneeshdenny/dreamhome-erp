import { costProjection, fromProgress } from "@/lib/forecast";
import type { Prisma, Project, ProjectPlan } from "@prisma/client";
import { D, sum, type Money } from "../finance/money";
import { day, percent } from "../finance/report";

export const defaultPlan = {
  months: 6,
  progress: null,
  remaining: null,
  contingency: new D(0),
  openingCash: new D(0),
  monthlyInflow: new D(0),
  includeLoanFunds: false,
  updatedAt: null,
};
export type Assumptions = Omit<ProjectPlan, "projectId" | "updatedAt"> & {
  updatedAt: Date | null;
};

export function compare(
  id: string | null,
  name: string,
  budget: Money | null,
  actual: Money,
) {
  // Test exact amounts before rounding the percentage for display.
  const threshold =
    budget === null
      ? null
      : budget.isZero()
        ? actual.gt(0)
          ? 100
          : null
        : ([100, 90, 75].find((level) =>
            actual.mul(100).gte(budget.mul(level)),
          ) ?? null);
  return {
    id,
    name,
    budget,
    actual,
    threshold,
    used: budget ? percent(actual, budget) : null,
    variance: budget?.minus(actual) ?? null,
  };
}
export type Comparison = ReturnType<typeof compare>;

export function monthKey(start: string, offset: number) {
  const [year, month] = start.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + offset, 1))
    .toISOString()
    .slice(0, 7);
}

export type Bill = {
  amount: Money;
  paidAmount: Money;
  createdAt: Date;
  dueDate: Date | null;
  categoryId: string | null;
  stageId: string | null;
};

export function forecast(
  bills: Bill[],
  stages: (Comparison & { completed: boolean })[],
  plan: Assumptions,
  start: string,
) {
  const billed = sum(bills);
  const unpaid = billed.minus(
    bills.reduce((total, bill) => total.plus(bill.paidAmount), new D(0)),
  );
  const open = stages.filter((s) => !s.completed);
  let base: Money | null = null;
  let method =
    "Add a remaining estimate or work progress to forecast new costs.";
  if (plan.remaining !== null) {
    base = plan.remaining;
    method = "Your estimate for work still to be billed.";
  } else if (plan.progress && billed.isZero() && plan.progress.lt(100)) {
    method =
      "There are no bills to extrapolate from. Enter an unbilled estimate instead.";
  } else if (plan.progress !== null) {
    base = new D(fromProgress(billed.toString(), plan.progress.toString()));
    method =
      "Billed cost extrapolated from " +
      plan.progress.toString() +
      "% completion.";
  } else if (open.length && open.every((s) => s.budget !== null)) {
    base = open.reduce((s, row) => s.plus(D.max(0, row.variance!)), new D(0));
    method =
      "Unused budgets for unfinished stages. Work outside those stages is excluded.";
  } else {
    const first = monthKey(start, -3);
    const history = bills.map((b) => ({
      month: day(b.createdAt).slice(0, 7),
      amount: b.amount,
    }));
    const recent = history.filter((b) => b.month >= first && b.month < start);
    if (recent.length) {
      const oldest = history.reduce(
        (min, b) => (b.month < min ? b.month : min),
        start,
      );
      const count = [1, 2, 3].filter(
        (i) => monthKey(start, -i) >= oldest,
      ).length;
      const rate = sum(recent).div(count);
      const current = sum(history.filter((b) => b.month === start));
      base = rate
        .mul(plan.months - 1)
        .plus(D.max(0, rate.minus(current)))
        .toDP(2);
      method =
        "Average billing over " +
        count +
        " prior calendar month" +
        (count === 1 ? "" : "s") +
        ", less this month’s bills up to the monthly average.";
    }
  }
  const projection =
    base === null
      ? null
      : costProjection(
          billed.toString(),
          unpaid.toString(),
          base.toString(),
          plan.contingency.toString(),
        );
  return {
    method,
    base,
    reserve: projection ? new D(projection.reserve) : null,
    work: projection ? new D(projection.work) : null,
    billed,
    unpaid,
    final: projection ? new D(projection.final) : null,
    needed: projection ? new D(projection.needed) : null,
  };
}

export async function budgetSnapshot(
  tx: Prisma.TransactionClient,
  project: Project,
  today: string,
) {
  const projectId = project.id;
  const [saved, bills, groups, phases] = await Promise.all([
    tx.projectPlan.findUnique({ where: { projectId } }),
    tx.expense.findMany({
      where: { projectId, deletedAt: null },
      select: {
        amount: true,
        paidAmount: true,
        createdAt: true,
        dueDate: true,
        categoryId: true,
        stageId: true,
      },
    }),
    tx.expenseCategory.findMany({
      orderBy: { name: "asc" },
      include: { budgets: { where: { projectId } } },
    }),
    tx.constructionStage.findMany({
      where: { projectId },
      orderBy: { name: "asc" },
    }),
  ]);
  const plan: Assumptions = saved ?? defaultPlan;
  const byCategory = new Map<string | null, Money>(),
    byStage = new Map<string | null, Money>();
  for (const b of bills) {
    byCategory.set(
      b.categoryId,
      (byCategory.get(b.categoryId) ?? new D(0)).plus(b.amount),
    );
    byStage.set(b.stageId, (byStage.get(b.stageId) ?? new D(0)).plus(b.amount));
  }
  const categories = groups.map((g) =>
    compare(
      g.id,
      g.name,
      g.budgets[0]?.budget ?? null,
      byCategory.get(g.id) ?? new D(0),
    ),
  );
  if (byCategory.has(null))
    categories.push(
      compare(null, "Uncategorized", null, byCategory.get(null)!),
    );
  const stages = phases.map((s) => ({
    ...compare(s.id, s.name, s.budget, byStage.get(s.id) ?? new D(0)),
    completed: s.status === "COMPLETED",
  }));
  const start = today.slice(0, 7);
  const estimate = forecast(bills, stages, plan, start);
  const overall = compare(
    project.id,
    project.name,
    project.budget,
    estimate.billed,
  );
  const alerts = [
    { ...overall, scope: "Project" },
    ...categories.map((c) => ({ ...c, scope: "Category" })),
    ...stages.map((s) => ({ ...s, scope: "Stage" })),
  ]
    .filter((c) => c.threshold !== null)
    .sort((a, b) => b.threshold! - a.threshold!);
  const budget = {
    overall,
    categories,
    stages: byStage.has(null)
      ? [
          ...stages,
          compare(null, "No stage assigned", null, byStage.get(null)!),
        ]
      : stages,
    alerts,
    estimate,
    plan,
    start,
  };
  return { budget, bills };
}
export type Budget = Awaited<ReturnType<typeof budgetSnapshot>>["budget"];
