import {protect} from "@/lib/auth"
import { plain, InvalidEntry, failure } from "@/services/finance/money";
import { NextResponse } from "next/server";
import { updateExpense, deleteExpense } from "@/services/expenses/service";

type RouteParams = {
    params: Promise<{
        id: string;
    }>;
};

async function handlePUT(
    request: Request,
    { params }: RouteParams
) {
    try {
        const { id } = await params;
        const body = await request.json();

        const amount = Number(body.amount);
        if (typeof body.title !== "string" || !body.title.trim() || amount >= 1e13 || !Number.isSafeInteger(Math.round(amount * 100)) ||
            amount <= 0 || Math.round(amount * 100) / 100 !== amount) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Enter a title and positive amount with up to two decimal places",
                },
                {
                    status: 400,
                }
            );
        }

        const expense = await updateExpense(id, {
            title: body.title, vendorId:body.vendorId,stageId:body.stageId,dueDate:body.dueDate,
            categoryId: body.categoryId,
            amount,
            note: body.note,
        });

        return NextResponse.json({
            success: true,
            data: plain(expense),
        });
    } catch (error) {
        if(error instanceof InvalidEntry) return failure(error);
        console.error("Expense Update error:", error);

        return NextResponse.json(
            {
                success: false,
                message: "failed to update expense",
            },
            {
                status: 500,
            }
        );
    }
}

async function handleDELETE(
    request: Request,
    { params }: RouteParams
) {
    try {
        const { id } = await params;
        await deleteExpense(id);
        return NextResponse.json({
            success: true,
            message: "Expense deleted successfully",
        });

    } catch (error) {
        if(error instanceof InvalidEntry) return failure(error);
        console.error("Expense delete error", error);
        const message  = error instanceof Error && error.name==='Error' ? error.message : "Failed to delete expense";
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
export const PUT=protect("EDITOR",handlePUT)

export const DELETE=protect("ADMIN",handleDELETE)
