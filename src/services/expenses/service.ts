import { categoryFor } from "@/services/automation/categories";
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
    where: { deletedAt: null },
    orderBy: { createdAt: "desc" },
    include: expenseRelations,
  });
}

export async function createExpense({
  autoCategory = true,
  ...input
}: CreateExpenseInput & { autoCategory?: boolean; quickKey?: string }) {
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
      categoryId:
        input.categoryId ||
        (autoCategory
          ? await categoryFor(
              project.id,
              input.title + " " + (input.note ?? ""),
            )
          : null),
    },
    include: expenseRelations,
  });
}

export async function updateExpense(id: string, input: UpdateExpenseInput) {
  const expense = await prisma.expense.findUniqueOrThrow({
    where: { deletedAt: null, id },
  });
  if (expense.paidAmount.gt(input.amount))
    throw new InvalidEntry("Amount cannot be below payments.");
  return prisma.expense.update({
    where: { deletedAt: null, id, paidAmount: expense.paidAmount },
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
  await prisma.$queryRaw`SELECT id FROM "Expense" WHERE id = ${id} FOR UPDATE`;
  if (
    await prisma.bankLine.count({
      where: { expensePayment: { expenseId: id } },
    })
  )
    throw new InvalidEntry(
      "Unmatch the expense payments in Bank reconciliation first.",
    );
  return prisma.expense.update({
    where: { id, deletedAt: null },
    data: { deletedAt: new Date() },
  });
}
