import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { D, sum } from "./money";
import { balances, loanList } from "./loans";

export function currentProject() {
  return prisma.project.findFirst({ orderBy: { createdAt: "asc" } });
}

export function contributionLedger() {
  return prisma.$transaction(readLedger, { isolationLevel: "RepeatableRead" });
}

export async function readLedger(
  tx: Prisma.TransactionClient,
  projectId?: string,
) {
  const [legacy, payments, repayments] = await Promise.all([
    tx.contribution.findMany({
      where: { expense: { deletedAt: null, projectId } },
      include: {
        person: true,
        expense: {
          include: {
            payments: {
              where: { deletedAt: null },
              include: { fundingSource: true },
            },
          },
        },
      },
    }),
    tx.expensePayment.findMany({
      where: {
        deletedAt: null,
        expense: { deletedAt: null, projectId },
        fundingSource: { type: "CONTRIBUTOR" },
      },
      include: {
        fundingSource: { include: { person: true } },
        expense: { select: { title: true } },
      },
    }),
    tx.loanPayment.findMany({
      where: { loan: { projectId } },
      include: { person: true, loan: true },
    }),
  ]);
  const claimed = new Set(legacy.map((c) => c.reconciledPaymentId));
  const pending = legacy
    .filter((c) => !c.reconciledPaymentId)
    .map((c) => ({
      ...c,
      matches: c.expense.payments.filter(
        (p) =>
          p.predatesReconciliation &&
          !claimed.has(p.id) &&
          p.fundingSource.personId === c.personId &&
          p.amount.eq(c.amount),
      ),
    }));
  const rows = [
    ...pending
      .filter((c) => !c.matches.length)
      .map((c) => ({
        id: "legacy-" + c.id,
        person: c.person,
        description: c.expense.title,
        amount: c.amount,
        date: c.paidAt,
        kind: "Legacy",
      })),
    ...payments.map((p) => ({
      id: p.id,
      person: p.fundingSource.person ?? {
        id: p.fundingSourceId,
        name: p.fundingSource.name,
      },
      description: p.expense.title,
      amount: p.amount,
      date: p.paidAt,
      kind: "Direct",
    })),
    ...repayments.map((p) => ({
      id: "emi-" + p.id,
      person: p.person,
      description: p.loan.title,
      amount: p.amount,
      date: p.paidAt,
      kind: "EMI",
    })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());
  return { rows, pending, total: sum(rows) };
}

export async function summary() {
  const [projects, expenses, loans, ledger] = await Promise.all([
    prisma.project.aggregate({ _sum: { budget: true } }),
    prisma.expense.aggregate({
      where: { deletedAt: null },
      _sum: { amount: true },
    }),
    loanList(),
    contributionLedger(),
  ]);
  const values = loans.map(balances);
  const complete = values.every((b) => b.outstanding !== null);
  return {
    totalBudget: projects._sum.budget ?? new D(0),
    totalExpenses: expenses._sum.amount ?? new D(0),
    totalLoans: loans.reduce((s, l) => s.plus(l.totalAmount), new D(0)),
    totalContributions: ledger.total,
    outstandingPrincipal: complete
      ? values.reduce((s, b) => s.plus(b.outstanding!), new D(0))
      : null,
    pendingMatches: ledger.pending.filter((c) => c.matches.length).length,
  };
}
