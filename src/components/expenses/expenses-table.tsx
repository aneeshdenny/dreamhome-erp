"use client";

import { useState } from "react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { ExpenseDetailsDialog } from "@/components/expenses/expense-details-dialog";

type Contribution = {
  id: string;
  amount: number;
  paidAt: string;
  person?: {
    name: string;
  } | null;
};

type ExpensePayment = {
  id: string;
  amount: number;
  paidAt: string | Date;
  note?: string | null;

  fundingSource: {
    id: string;
    name: string;
    type: string;
    isActive: boolean;
  };
};

type Expense = {
  id: string;
  title: string;
  amount: number;
  paidAmount: number;
  dueAmount: number | null;
  note?: string | null;
  createdAt: string | Date;
  updatedAt: string | Date;
  categoryId?: string | null;

  category?: {
    name: string;
  } | null;

  contributions?: Contribution[];
  payments?: ExpensePayment[];
};

type ExpensesTableProps = {
  expenses: Expense[];
};

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function ExpensesTable({ expenses }: ExpensesTableProps) {
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  function openDetails(expense: Expense) {
    setSelectedExpense(expense);
    setDetailsOpen(true);
  }

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Title</TableHead>
            <TableHead>Category</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead className="text-right">Paid</TableHead>
            <TableHead className="text-right">Due</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {expenses.map((expense) => (
            <TableRow
              key={expense.id}
              onClick={() => openDetails(expense)}
              className="cursor-pointer hover:bg-zinc-50"
            >
              <TableCell className="font-medium">
                {expense.title}
              </TableCell>

              <TableCell>
                {expense.category?.name ?? "-"}
              </TableCell>

              <TableCell className="text-right">
                {formatCurrency(expense.amount)}
              </TableCell>

              <TableCell className="text-right">
                {formatCurrency(expense.paidAmount)}
              </TableCell>

              <TableCell
                className={`text-right font-medium ${
                  (expense.dueAmount ?? 0) > 0
                    ? "text-red-600"
                    : "text-green-600"
                }`}
              >
                {formatCurrency(expense.dueAmount ?? 0)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <ExpenseDetailsDialog
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        expense={selectedExpense}
        onExpenseUpdated={setSelectedExpense}
        />
    </>
  );
}