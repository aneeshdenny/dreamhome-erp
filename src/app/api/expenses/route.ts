import {protect} from "@/lib/auth"
import { plain, InvalidEntry, failure } from "@/services/finance/money";
import { NextResponse } from "next/server";
import { createExpense, getExpenses } from "@/services/expenses/service";

async function handleGET() {
    try {
        const expenses = await getExpenses();

        return NextResponse.json({
            success: true,
            data: plain(expenses),
        });
    } catch (error) {
        if(error instanceof InvalidEntry) return failure(error);
        console.error("Expenses fetch error:", error);

        return NextResponse.json({
            success: false,
            message: "Failed to Load Expenses",
        },
        {
            status: 500,
        }
      );
    }
}

async function handlePOST(request: Request) {
    try {
        const body =await request.json();

        const amount = Number(body.amount);
        if (typeof body.title !== "string" || !body.title.trim() || amount >= 1e13 || !Number.isSafeInteger(Math.round(amount * 100)) ||
            amount <= 0 || Math.round(amount * 100) / 100 !== amount) {
            return NextResponse.json({
                success: false,
                message: "Enter a title and positive amount with up to two decimal places",
            },
            {
                status: 400,
            }
        );
        }

        const expense = await createExpense({
            title: body.title, vendorId:body.vendorId,stageId:body.stageId,dueDate:body.dueDate,
            categoryId: body.categoryId,
            autoCategory:body.autoCategory!==false,
            amount,
            note: body.note,
        });

        return NextResponse.json(
            {
                success: true,
                data: plain(expense),
            },
            {
                status: 201,
            }
        );
    } catch (error) {
        if(error instanceof InvalidEntry) return failure(error);
        console.error("Expense create error:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Failed to create expense",
            },
            {
                status: 500,
            }
        );
    }
}
export const GET=protect("VIEWER",handleGET)

export const POST=protect("EDITOR",handlePOST)
