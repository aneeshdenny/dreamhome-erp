import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { D, InvalidEntry, sum, type Money } from "./money";

export async function lockSource(tx: Prisma.TransactionClient, id: string) {
  await tx.$queryRaw`SELECT id FROM "FundingSource" WHERE id = ${id} FOR UPDATE`;
  return tx.fundingSource.findUniqueOrThrow({ where: { id } });
}

export async function lockLoan(
  tx: Prisma.TransactionClient,
  id: string,
  projectId: string,
) {
  await tx.$queryRaw`SELECT id FROM "Loan" WHERE id = ${id} FOR UPDATE`;
  const loan = await tx.loan.findFirst({
    where: { id, projectId },
    include: { payments: true },
  });
  if (!loan) throw new InvalidEntry("Loan not found in this project.");
  return loan;
}

export async function checkFunds(
  tx: Prisma.TransactionClient,
  loanId: string,
  projectId: string,
  extra: Money,
  excludeId?: string,
) {
  const loan = await lockLoan(tx, loanId, projectId);
  if (!loan.disbursed)
    throw new InvalidEntry("Confirm the disbursed amount in Loans first.");
  const used = await tx.expensePayment.aggregate({
    where: {deletedAt:null,expense:{deletedAt:null}, fundingSource: { loanId },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    _sum: { amount: true },
  });
  if (extra.plus(used._sum.amount ?? 0).gt(loan.disbursed))
    throw new InvalidEntry("Payment exceeds available disbursed funds.");
}

export function balances(loan: {
  disbursed: Money | null;
  payments: { amount: Money; principal: Money | null }[];
  sources: { payments: { amount: Money }[] }[];
}) {
  const used = sum(loan.sources.flatMap((s) => s.payments));
  const paid = sum(loan.payments);
  const pending = loan.payments.some((p) => p.principal === null);
  const principal = loan.payments.reduce(
    (s, p) => s.plus(p.principal ?? 0),
    new D(0),
  );
  return {
    used,
    paid,
    principal,
    pending,
    interest: pending ? null : paid.minus(principal),
    available: loan.disbursed?.minus(used) ?? null,
    outstanding: pending ? null : (loan.disbursed?.minus(principal) ?? null),
  };
}

export function loanList(
  projectId?: string,
  db: Prisma.TransactionClient = prisma,
) {
  return db.loan.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" },
    include: {
      payments: { include: { person: true }, orderBy: { paidAt: "desc" } },
      sources: { include: { payments: {where:{deletedAt:null,expense:{deletedAt:null},}, select: { amount: true } } } },
    },
  });
}
