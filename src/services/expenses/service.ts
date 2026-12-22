import { prisma } from "@/lib/prisma";


export type CreateExpenseInput = {
    title: string;
    categoryId?: string;
    amount: number;
    paidAmount: number;
    note?: string;
};

export type UpdateExpenseInput = {
    title: string;
    categoryId?: string;
    amount: number;
    paidAmount: number;
    note?: string;
};

export async function getExpenses() {
    return prisma.expense.findMany({
        orderBy: {
            createdAt: "desc",
        },
        include: {
            category: true,
            project: true,
            contributions: {
                include: {
                    person: true,
                },
            },

            payments: {
                orderBy: {
                    paidAt: "desc",
                },
                include: {
                    fundingSource: true,
                },
            },
        },
    });
}

export async function createExpense(input: CreateExpenseInput) {
    const project = await prisma.project.findFirst({
        orderBy: {
            createdAt: "asc",
        },
    });

    if(!project) {
        throw new Error("No project found. Please create a project first.");
    }

    const dueAmount = input.amount - input.paidAmount;

    return prisma.expense.create({
        data: {
            title: input.title,
            amount: input.amount,
            paidAmount: 0,
            dueAmount: input.amount,
            note: input.note,
            projectId:project.id,
            categoryId: input.categoryId || null,
        },
        include: {
            category: true,
            project: true,
            payments: {
                orderBy: {
                    paidAt: "desc",
                },
                include: {
                    fundingSource: true,
                },
            },
        },
    });
}

export async function updateExpense(
    id: string,
    input: UpdateExpenseInput
) {
    const dueAmount = input.amount - input.paidAmount;

    return prisma.expense.update({
        where: {
            id,
        },
        data: {
            title: input.title,
            amount: input.amount,
            paidAmount: input.paidAmount,
            dueAmount,
            note: input.note,
            categoryId: input.categoryId || null,
        },
        include:{
            category: true,
            project: true,
            contributions: {
                include: {
                    person: true,
                },
            },
            payments: {
                orderBy: {
                    paidAt: "desc",
                },
                include: {
                    fundingSource: true,
                },
            },
        },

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