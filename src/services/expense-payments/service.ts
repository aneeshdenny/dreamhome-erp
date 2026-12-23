import type { PaymentInfo } from "@/lib/tracking";
import { expenseRelations } from "@/services/expenses/tracking";
import { amount, InvalidEntry } from "@/services/finance/money";
import { lockSource, checkFunds } from "@/services/finance/loans";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export type CreateExpensePaymentInput = PaymentInfo & {
  expenseId: string;
  fundingSourceId: string;
  amount: number;
  paidAt?: Date;
  note?: string;
};

export type UpdateExpensePaymentInput = PaymentInfo & {
  fundingSourceId: string;
  amount: number;
  paidAt?: Date;
  note?: string | null;
};

export async function getExpensePayments() {
  return prisma.expensePayment.findMany({
    where: { deletedAt: null, expense: { deletedAt: null } },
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
        : (
            await tx.expensePayment.findUnique({
              where: { deletedAt: null, id: change.id },
            })
          )?.expenseId;
    if (!expenseId) throw new InvalidEntry("Expense payment not found");

    // Serialize changes for one expense, including edits to its total.
    await tx.$queryRaw`SELECT id FROM "Expense" WHERE id = ${expenseId} FOR UPDATE`;
    const expense = await tx.expense.findUnique({
      where: { deletedAt: null, id: expenseId },
    });
    if (!expense) throw new InvalidEntry("Expense not found");
    const previous =
      change.kind === "create"
        ? null
        : await tx.expensePayment.findUnique({
            where: { deletedAt: null, id: change.id },
          });
    if (change.kind !== "create" && !previous)
      throw new InvalidEntry("Expense payment not found");

    if (
      previous &&
      (await tx.bankLine.findUnique({
        where: { expensePaymentId: previous.id },
      }))
    )
      throw new InvalidEntry(
        "Unmatch this payment in Bank reconciliation first.",
      );

    // Preserve paid amounts recorded before the payment ledger was introduced.
    const base = expense.paidAmount.minus(previous?.amount ?? 0);
    if (base.lt(0))
      throw new InvalidEntry("Payment history exceeds recorded paid amount");
    let paid = base;
    if (change.kind === "delete") {
      await tx.expensePayment.update({
        data: { deletedAt: new Date() },
        where: { deletedAt: null, id: change.id },
      });
    } else {
      const input = change.input;
      const source = await lockSource(tx, input.fundingSourceId);
      if (!source || source.projectId !== expense.projectId)
        throw new InvalidEntry("Funding source not found");
      if (!source.isActive && previous?.fundingSourceId !== source.id)
        throw new InvalidEntry("Inactive funding source");
      const value = amount(input.amount);
      paid = paid.plus(value);
      if (paid.gt(expense.amount))
        throw new InvalidEntry("Payment exceeds remaining balance");
      if (source.type === "HOME_LOAN") {
        if (!source.loanId)
          throw new InvalidEntry("Link this funding source in Loans first.");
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
        method: input.method,
        reference: input.reference,
        paidAt: input.paidAt,
        fundingSourceId: source.id,
        note: input.note?.trim() || null,
      };
      if (change.kind === "create")
        await tx.expensePayment.create({ data: { ...data, expenseId } });
      else
        await tx.expensePayment.update({
          where: { deletedAt: null, id: change.id },
          data,
        });
    }
    return tx.expense.update({
      where: { deletedAt: null, id: expenseId },
      data: { paidAmount: paid, dueAmount: expense.amount.minus(paid) },
      include: expenseRelations,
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
