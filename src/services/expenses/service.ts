import { prisma } from "@/lib/prisma";
import { InvalidEntry, D } from "@/services/finance/money";
import { assignments, expenseRelations, type TrackingInput } from "./tracking";
import { currentProject } from "@/services/finance/service";

export type CreateExpenseInput = TrackingInput & {
  title: string;
  categoryId?: string;
  amount: number;
  note?: string;
};
export type UpdateExpenseInput = CreateExpenseInput;

export function getExpenses() {
  return prisma.expense.findMany({
    orderBy: { createdAt: "desc" },
    include: expenseRelations,
  });
}

export async function createExpense(input: CreateExpenseInput) {
  const project = await currentProject();
  if (!project) throw new InvalidEntry("Create a project in Settings first.");
  return prisma.expense.create({
    data: {
      ...input,
      ...(await assignments(input, project.id)),
      title: input.title.trim(),
      paidAmount: 0,
      dueAmount: input.amount,
      projectId: project.id,
      categoryId: input.categoryId || null,
    },
    include: expenseRelations,
  });
}

export async function updateExpense(id: string, input: UpdateExpenseInput) {
  const expense = await prisma.expense.findUniqueOrThrow({ where: { id } });
  if (expense.paidAmount.gt(input.amount))
    throw new InvalidEntry("Amount cannot be below payments.");
  return prisma.expense.update({
    where: { id, paidAmount: expense.paidAmount },
    data: {
      ...input,
      ...(await assignments(input, expense.projectId)),
      title: input.title.trim(),
      dueAmount: new D(input.amount).minus(expense.paidAmount),
      categoryId: input.categoryId || null,
    },
    include: expenseRelations,
  });
}

export async function deleteExpense(id: string) {
  return prisma.$transaction(async (tx) => {
    const expense = await tx.expense.findUnique({
      where: {
        id,
      },
      select: {
        id: true,
      },
    });

    if (!expense) {
      throw new Error("Expense not found");
    }

    await tx.expensePayment.deleteMany({
      where: {
        expenseId: id,
      },
    });

    await tx.contribution.deleteMany({
      where: {
        expenseId: id,
      },
    });

    return tx.expense.delete({
      where: {
        id,
      },
    });
  });
}
