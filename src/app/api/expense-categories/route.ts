import {protect} from "@/lib/auth"
import { NextResponse } from "next/server";

import { 
    createExpenseCategory,
    getExpenseCategory,
} from "@/services/expense-categories/services";

async function handleGET() {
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

async function handlePOST(request: Request) {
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
export const GET=protect("VIEWER",handleGET)

export const POST=protect("ADMIN",handlePOST)
