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

// const expenseInclude = {
//     project: true,
//     category: true,

//     contributions: {
//         include: {
//             person: true,
//         }, 
//     },
//     payments: {
//         orderBy: {
//             paidAt: "desc",
//         },
//         include: {
//             fundingSource: true,
//         },
//     },
// };

async function recalculateExpense(
    tx: Prisma.TransactionClient,
    expenseId: string
) {
    const expense = await tx.expense.findUnique({
        where: {
            id: expenseId,
        },
    });

    if(!expense) {
        throw new Error("Expense not found");
    }

    const paymentSummary = await tx.expensePayment.aggregate({
        where: {
            expenseId,
        },
        _sum: {
            amount: true,
        },
    });

    const paidAmount = paymentSummary._sum.amount ?? 0;
    const dueAmount = Math.max(expense.amount - paidAmount, 0);

    await tx.expense.update({
        where: {
            id: expenseId,
        },
        data: {
            paidAmount,
            dueAmount,
        },
    });

    const updatedExpense = await tx.expense.findUnique({
        where: {
            id: expenseId,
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

    if(!updatedExpense) {
        throw new Error("Updated expense not found");
    }

    return updatedExpense;
}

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

export async function createExpensePayment(
    input: CreateExpensePaymentInput
) {
    return prisma.$transaction(async (tx) => {
        const expense = await tx.expense.findUnique({
            where: {
                id: input.expenseId,
            },
        });

        if (!expense) {
            throw new Error("Expense not found");
        }

        const fundingSource = await tx.fundingSource.findUnique({
            where: {
                id: input.fundingSourceId,
            },
        });

        if (!fundingSource) {
            throw new Error("Funding Source not found");
        }

        if (!fundingSource.isActive) {
            throw new Error("Cannot use an inactive funding source");
        }

        if (input.amount<=0) {
            throw new Error("Payment amount must be greater than zero");
        }

        const existingPayments = await tx.expensePayment.aggregate({
            where: {
                expenseId: input.expenseId,
            },
            _sum: {
                amount: true,
            },
        });

        const alreadyPaid = existingPayments._sum.amount ?? 0;
        const remainigDue = expense.amount - alreadyPaid;

        if (input.amount > remainigDue) {
            throw new Error(`Payment amount exceeds the remainig due amount of ₹${recalculateExpense}`);
        }

        const payment = await tx.expensePayment.create({
            data: {
                expenseId: input.expenseId,
                fundingSourceId: input.fundingSourceId,
                amount: input.amount,
                paidAt: input.paidAt ?? new Date(),
                note: input.note?.trim() || null,
            },
            include: {
                expense: true,
                fundingSource: true,
            },
        });

        const newPaidAmount = alreadyPaid + input.amount;
        const newDueAmount = Math.max(expense.amount - newPaidAmount, 0);

        await tx.expense.update({
            where: {
                id: input.expenseId,
            },
            data: {
                paidAmount: newPaidAmount,
                dueAmount: newDueAmount,
            },
        });
        const updatedExpense = await tx.expense.findUnique({
            where: {
                id: input.expenseId,
            },
            include: {
                project: true,
                category: true,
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
        if(!updatedExpense) {
            throw new Error("Updated expense not found");
        }
        return updatedExpense;
    });
}

export async function updateExpensePayment(paymentId: string, input: UpdateExpensePaymentInput) {
    return prisma.$transaction(async (tx) => {
        const existingPayment = await tx.expensePayment.findUnique({
            where: {
                id: paymentId,
            },
        });
        
        if(!existingPayment) {
            throw new Error("Expense payment not found");
        }

        const expense = await tx.expense.findUnique({
            where: {
                id: existingPayment.expenseId,
            },
        });

        if(!expense) {
            throw new Error("Expense not found");
        }

        const fundingSource = await tx.fundingSource.findUnique({
            where: {
                id: input.fundingSourceId,
            },
        });

        if(!fundingSource) {
            throw new Error("Funding source not found");
        }

        if(!fundingSource.isActive) {
            throw new Error(
                "Inactive funding sources cannot be used for payments"
            );
        }

        if(input.amount <=0) {
            throw new Error("Payment amount must be greater than zero");
        }

        const otherPaymentsSummary = await tx.expensePayment.aggregate({
            where: {
                expenseId: existingPayment.expenseId,
                id: {
                    not: paymentId,
                },
            },
            _sum: {
                amount: true,
            },
        });

        const otherPaymentTotal = otherPaymentsSummary._sum.amount ?? 0;
        const maximumAllowedAmount = expense.amount - otherPaymentTotal;

        if(input.amount > maximumAllowedAmount) {
            throw new Error(
                `Payment amount cannot excced ₹${maximumAllowedAmount}`
            );
        }

        await tx.expensePayment.update({
            where: {
                id: paymentId,
            },
            data: {
                fundingSourceId: input.fundingSourceId,
                amount: input.amount,
                paidAt: input.paidAt ?? existingPayment.paidAt,
                note: input.note?.trim() || null,
            },
        });

        return recalculateExpense(tx, existingPayment.expenseId);
    });
}

export async function deleteExpensePayment(paymentId: string) {
    return prisma.$transaction(async (tx) => {
        const existingPayment = await tx.expensePayment.findUnique({
            where: {
                id: paymentId,
            },
        });

        if(!existingPayment) {
            throw new Error("Expense payment not found");
        }

        const expenseId = existingPayment.expenseId;

        await tx.expensePayment.delete({
            where: {
                id: paymentId,
            },
        });

        return recalculateExpense(tx, expenseId);
    });
}