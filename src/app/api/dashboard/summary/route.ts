import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const [projects, expenses, loans, contributions] = await Promise.all([
            prisma.project.findMany(),
            prisma.expense.findMany(),
            prisma.loan.findMany(),
            prisma.contribution.findMany(),
        ]);

        const totalBudget = projects.reduce(
            (sum, project) => sum + (project.budget ?? 0), 0
        );

        const totalExpenses = expenses.reduce(
            (sum, expense) => sum + expense.amount, 0
        );

        const totalLoans = loans.reduce(
            (sum, loan) => sum + loan.totalAmount, 0
        );

        const totalContributions = contributions.reduce(
            (sum, contribution) => sum + contribution.amount, 0
        );

        return NextResponse.json({
            success: true,
            data: {
                totalBudget,
                totalExpenses,
                totalLoans,
                totalContributions,
            },
        });
    } catch (error) {
        console.error("Dashboard summary error:", error);
        return NextResponse.json(
            {
                success: false,
                message: "Failed to load dashboard summary",
            },
            {
                status: 500,
            }
        );
    }
    
}