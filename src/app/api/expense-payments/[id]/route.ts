import { paymentInfo } from "@/services/expenses/tracking";
import { plain } from "@/services/finance/money";
import { NextRequest, NextResponse } from "next/server";

import { deleteExpensePayment, updateExpensePayment } from "@/services/expense-payments/service";

type RouteContext = {
    params: Promise<{
        id: string;
    }>;
};

export async function PUT(request: NextRequest, context: RouteContext) {
    try {
        const { id } = await context.params;
        const body = await request.json();

        if(!body.fundingSourceId) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Funding Source is required",
                },
                {
                    status: 400,
                }
            );
        }

        const amount = Number(body.amount);

        if(!Number.isFinite(amount) || amount <=0) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Payment amount must be greater than zero",
                },
                {
                    status: 400,
                }
            );
        }

        const updatedExpense = await updateExpensePayment(
            id,
            {
                fundingSourceId: body.fundingSourceId,
                amount,
                paidAt: body.paidAt ? new Date(body.paidAt) : undefined,
                note: body.note, ...paymentInfo(body),
            }
        );

        return NextResponse.json({
            success: true,
            data: plain(updatedExpense),
        });
    } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to update payment";

        return NextResponse.json(
            {
                success: false,
                message,
            },
            {
                status: 400,
            }
        );
    }
}

export async function DELETE(
    _request: NextRequest,
    context: RouteContext
) {
    try {
        const { id } = await context.params;

        const updatedExpense = await deleteExpensePayment(id);
        return NextResponse.json({
            success: true,
            data: plain(updatedExpense),
        });
    } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to delete payment";

        return NextResponse.json(
            {
                success: false,
                message,
            },
            {
                status: 400,
            }
        );
    }
}