import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";

import { AddExpenseDialog } from "@/components/expenses/add-expense-dialog";

import { getExpenses } from "@/services/expenses/service";
import { ExpensesTable } from "@/components/expenses/expenses-table";

type Expense = {
    id: string;
    title: string;
    amount: number;
    paidAmount: number;
    dueAmount: number | null;
    note?: string | null;
    categoryId?: string | null;
    category?: {
        name: string;
    } | null;
};


export default async function ExpensesPage() {
    const expenses: Expense[] = await getExpenses();

    return (
        <div className="flex-1 bg-zinc-100 p-6">
            <div className="mb-8 flex items-start justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">
                        Expenses
                    </h1>

                    <p className="text-zinc-500">
                        Manage all construction expenses here.
                    </p>
                </div>

                <AddExpenseDialog />
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>All Expenses</CardTitle>
                </CardHeader>

                <CardContent>
                    <ExpensesTable expenses={expenses} />
                </CardContent>
            </Card>
        </div>
    );
}