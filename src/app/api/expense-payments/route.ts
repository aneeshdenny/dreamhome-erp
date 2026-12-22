import {protect} from "@/lib/auth"
import { paymentInfo } from "@/services/expenses/tracking";
import { plain } from "@/services/finance/money";
import { NextResponse } from "next/server";

import {
    getExpensePayments,
    createExpensePayment,
} from "@/services/expense-payments/service";

async function handleGET() {
    try {
        const payments = await getExpensePayments();

        return NextResponse.json({
            success: true,
            data: plain(payments),
        });
    } catch (error) {
        console.error("Expense payments fetch error", error);

        return NextResponse.json(
            {
                success: false,
                message: "Failed to load expense payments",
            },
            { status: 500 }
        );
    }
}

async function handlePOST(request: Request) {
    try {
        const body = await request.json();

        if (
            !body.expenseId ||
            !body.fundingSourceId ||
            !body.amount
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Expense, funding source and amount are required",
                },
                { status: 400 }
            );
        }

        const updatedExpense = await createExpensePayment({
            expenseId: body.expenseId,
            fundingSourceId: body.fundingSourceId,
            amount: Number(body.amount),
            paidAt: body.paidAt ? new Date(body.paidAt) : undefined,
            note: body.note, ...paymentInfo(body),
        });

        return NextResponse.json(
            {
                success: true,
                data: plain(updatedExpense),
            },
            { status: 201 }
        );
    } catch (error) {
        console.error("Expense payment create error:", error);

        const message = 
            error instanceof Error && error.name==='Error' ? error.message : "Failed to create expense payment";

        return NextResponse.json(
            {
                success: false,
                message,
            },
            { status: 400 }
        );
    }
}
export const GET=protect("VIEWER",handleGET)

export const POST=protect("EDITOR",handlePOST)
