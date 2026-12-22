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
import { formatCurrency } from "@/lib/formatters";
import type { Expense } from "./types";

type ExpensesTableProps = {
  expenses: Expense[];
};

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
            <TableHead>Category</TableHead><TableHead>Vendor / stage</TableHead><TableHead>Due date</TableHead>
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
                <button className="text-left hover:underline" type="button">{expense.title}</button>
                {!!expense.receipts?.length && <span className="block text-xs text-teal-700">Receipts · {expense.receipts.length}</span>}
              </TableCell>

              <TableCell>
                {expense.category?.name ?? "-"}
              </TableCell>
              <TableCell>{expense.vendor?.name??"—"}<span className="block text-xs text-zinc-500">{expense.stage?.name??"—"}</span></TableCell>
              <TableCell>{expense.dueDate?new Date(expense.dueDate).toISOString().slice(0,10):"—"}</TableCell>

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