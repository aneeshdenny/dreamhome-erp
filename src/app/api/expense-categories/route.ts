import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

import { 
    createExpenseCategory,
    getExpenseCategory,
} from "@/services/expense-categories/services";

export async function GET() {
    try {
        const categories = await getExpenseCategory();

        return NextResponse.json({
            success: true,
            data: categories,
        });
    } catch (error) {
        console.error("Expense categories fetch error:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Failed to load expense categories",
            },
            {
                status: 500,
            }
        );
    }
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const name = String(body.name ?? "").trim();

        if(!name) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Category name is required",
                },
                {
                    status: 400,
                }
            );
        }

        const category = await createExpenseCategory({ name });

        return NextResponse.json(
            {
                success: true,
                data: category,
            },
            {
                status: 201,
            }
        );
    } catch (error) {
        console.error("Expense Category create error:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Failed to create expense category",
            },
            {
                status: 500,
            }
        );
    }
}