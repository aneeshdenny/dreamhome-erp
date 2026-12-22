import { prisma } from "@/lib/prisma";

export type CreateExpenseCategoryInput = {
    name: string;
};

export async function getExpenseCategory() {
    return prisma.expenseCategory.findMany({
        orderBy: {
            name: "asc",
        },
    });
}

export async function createExpenseCategory(input: CreateExpenseCategoryInput) {
    return prisma.expenseCategory.create({
        data: {
            name: input.name.trim(),
        },
    });
}