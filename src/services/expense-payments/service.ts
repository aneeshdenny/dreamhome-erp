import { amount } from "@/services/finance/money";
import { lockSource, checkFunds } from "@/services/finance/loans";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export type CreateExpensePaymentInput = {
  expenseId: string;
  fundingSourceId: string;
  amount: number;
  paidAt?: Date;
  note?: string;
};

export type UpdateExpensePaymentInput = {
  fundingSourceId: string;
  amount: number;
  paidAt?: Date;
  note?: string | null;
};

export async function getExpensePayments() {
  return prisma.expensePayment.findMany({
    orderBy: {
      paidAt: "desc",
    },
    include: {
      expense: true,
      fundingSource: true,
    },
  });
}

type Change =
  | { kind: "create"; input: CreateExpensePaymentInput }
  | { kind: "update"; id: string; input: UpdateExpensePaymentInput }
  | { kind: "delete"; id: string };

async function changePayment(change: Change) {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const expenseId =
      change.kind === "create"
        ? change.input.expenseId
        : (await tx.expensePayment.findUnique({ where: { id: change.id } }))
            ?.expenseId;
    if (!expenseId) throw new Error("Expense payment not found");

    // Serialize changes for one expense, including edits to its total.
    await tx.$queryRaw`SELECT id FROM "Expense" WHERE id = ${expenseId} FOR UPDATE`;
    const expense = await tx.expense.findUnique({ where: { id: expenseId } });
    if (!expense) throw new Error("Expense not found");
    const previous =
      change.kind === "create"
        ? null
        : await tx.expensePayment.findUnique({ where: { id: change.id } });
    if (change.kind !== "create" && !previous)
      throw new Error("Expense payment not found");

    // Preserve paid amounts recorded before the payment ledger was introduced.
    const base = expense.paidAmount.minus(previous?.amount ?? 0);
    if (base.lt(0))
      throw new Error("Payment history exceeds recorded paid amount");
    let paid = base;
    if (change.kind === "delete") {
      await tx.expensePayment.delete({ where: { id: change.id } });
    } else {
      const input = change.input;
      const source = await lockSource(tx, input.fundingSourceId);
      if (!source || source.projectId !== expense.projectId)
        throw new Error("Funding source not found");
      if (!source.isActive && previous?.fundingSourceId !== source.id)
        throw new Error("Inactive funding source");
      const value = amount(input.amount);
      paid = paid.plus(value);
      if (paid.gt(expense.amount))
        throw new Error("Payment exceeds remaining balance");
      if (source.type === "HOME_LOAN") {
        if (!source.loanId)
          throw new Error("Link this funding source in Loans first.");
        await checkFunds(
          tx,
          source.loanId,
          expense.projectId,
          value,
          previous?.id,
        );
      }
      const data = {
        amount: input.amount,
        paidAt: input.paidAt,
        fundingSourceId: source.id,
        note: input.note?.trim() || null,
      };
      if (change.kind === "create")
        await tx.expensePayment.create({ data: { ...data, expenseId } });
      else await tx.expensePayment.update({ where: { id: change.id }, data });
    }
    return tx.expense.update({
      where: { id: expenseId },
      data: { paidAmount: paid, dueAmount: expense.amount.minus(paid) },
      include: {
        project: true,
        category: true,
        contributions: { include: { person: true } },
        payments: {
          orderBy: { paidAt: "desc" },
          include: { fundingSource: true },
        },
      },
    });
  });
}

export function createExpensePayment(input: CreateExpensePaymentInput) {
  return changePayment({ kind: "create", input });
}

export function updateExpensePayment(
  id: string,
  input: UpdateExpensePaymentInput,
) {
  return changePayment({ kind: "update", id, input });
}

export function deleteExpensePayment(id: string) {
  return changePayment({ kind: "delete", id });
}
