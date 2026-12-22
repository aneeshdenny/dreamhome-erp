import { prisma } from "@/lib/prisma";

export function currentProject() {
  return prisma.project.findFirst({ orderBy: { createdAt: "asc" } });
}

export async function contributionLedger() {
  const [legacy, payments] = await prisma.$transaction([
    prisma.contribution.findMany({
      include: { person: true, expense: { select: { title: true } } },
    }),
    prisma.expensePayment.findMany({
      where: { fundingSource: { type: "CONTRIBUTOR" } },
      include: { fundingSource: true, expense: { select: { title: true } } },
    }),
  ]);
  return [
    ...legacy.map(row => ({
      id: "legacy-" + row.id, name: row.person.name, expense: row.expense.title,
      amount: row.amount, date: row.paidAt, legacy: true,
    })),
    ...payments.map(row => ({
      id: row.id, name: row.fundingSource.name, expense: row.expense.title,
      amount: row.amount, date: row.paidAt, legacy: false,
    })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());
}

export async function summary() {
  const [projects, expenses, loans, legacy, payments] = await prisma.$transaction([
    prisma.project.aggregate({ _sum: { budget: true } }),
    prisma.expense.aggregate({ _sum: { amount: true } }),
    prisma.loan.aggregate({ _sum: { totalAmount: true } }),
    prisma.contribution.aggregate({ _sum: { amount: true } }),
    prisma.expensePayment.aggregate({
      where: { fundingSource: { type: "CONTRIBUTOR" } }, _sum: { amount: true },
    }),
  ]);
  return {
    totalBudget: projects._sum.budget ?? 0,
    totalExpenses: expenses._sum.amount ?? 0,
    totalLoans: loans._sum.totalAmount ?? 0,
    totalContributions: (legacy._sum.amount ?? 0) + (payments._sum.amount ?? 0),
  };
}
