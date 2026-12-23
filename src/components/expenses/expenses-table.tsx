"use client";
import { T } from "@/components/mobile/language";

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
      {!expenses.length && (
        <p className="py-6 text-center text-sm text-slate-500">
          <T text="No expenses found. Try changing the filters." />
        </p>
      )}
      <div className="divide-y md:hidden">
        {expenses.map((e) => (
          <button
            type="button"
            key={e.id}
            onClick={() => openDetails(e)}
            className="flex w-full justify-between gap-3 py-4 text-left text-sm"
          >
            <span className="min-w-0 break-words font-medium">
              {e.title}
              <span className="block text-xs text-slate-500">
                {e.category?.name ?? <T text="Uncategorized" />}
              </span>
            </span>
            <span className="shrink-0 text-right font-semibold">
              {formatCurrency(e.amount)}
              <span className="block text-xs text-teal-800">
                {(e.dueAmount ?? 0) > 0 ? (
                  <T text={formatCurrency(e.dueAmount ?? 0) + " due"} />
                ) : (
                  <T text="Paid" />
                )}
              </span>
            </span>
          </button>
        ))}
      </div>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                <T text="Title" />
              </TableHead>
              <TableHead>
                <T text="Category" />
              </TableHead>
              <TableHead>
                <T text="Vendor / stage" />
              </TableHead>
              <TableHead>
                <T text="Due date" />
              </TableHead>
              <TableHead className="text-right">
                <T text="Amount" />
              </TableHead>
              <TableHead className="text-right">
                <T text="Paid" />
              </TableHead>
              <TableHead className="text-right">
                <T text="Due" />
              </TableHead>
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
                  <button className="text-left hover:underline" type="button">
                    {expense.title}
                  </button>
                  {!!expense.receipts?.length && (
                    <span className="block text-xs text-teal-700">
                      <T text="Receipts ·" /> {expense.receipts.length}
                    </span>
                  )}
                </TableCell>

                <TableCell>{expense.category?.name ?? "-"}</TableCell>
                <TableCell>
                  {expense.vendor?.name ?? "—"}
                  <span className="block text-xs text-zinc-500">
                    {expense.stage?.name ?? "—"}
                  </span>
                </TableCell>
                <TableCell>
                  {expense.dueDate
                    ? new Date(expense.dueDate).toISOString().slice(0, 10)
                    : "—"}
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
      </div>

      <ExpenseDetailsDialog
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        expense={selectedExpense}
        onExpenseUpdated={setSelectedExpense}
      />
    </>
  );
}
