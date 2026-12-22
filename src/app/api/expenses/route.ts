import { NextResponse } from "next/server";
import { createExpense, getExpenses } from "@/services/expenses/service";

export async function GET() {
    try {
        const expenses = await getExpenses();

        return NextResponse.json({
            success: true,
            data: expenses,
        });
    } catch (error) {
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

export async function POST(request: Request) {
    try {
        const body =await request.json();

        if (!body.title || !body.amount) {
            return NextResponse.json({
                success: false,
                message: "Title and amount are required",
            },
            {
                status: 400,
            }
        );
        }

        const expense = await createExpense({
            title: body.title,
            categoryId: body.categoryId,
            amount: Number(body.amount),
            paidAmount: Number(body.paidAmount ?? 0),
            note: body.note,
        });

        return NextResponse.json(
            {
                success: true,
                data: expense,
            },
            {
                status: 201,
            }
        );
    } catch (error) {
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