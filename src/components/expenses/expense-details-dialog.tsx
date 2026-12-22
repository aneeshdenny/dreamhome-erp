"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";


import { EditExpensePaymentDialog } from "./edit-expense-payment-dialog";
import { DeleteExpensePaymentButton } from "./delete-expense-payment-button";
import { EditExpenseDialog } from "@/components/expenses/edit-expense-dialog";
import { DeleteExpenseButton } from "@/components/expenses/delete-expense-button";
import { AddExpensePaymentDialog } from "./add-expense-payment-dialog";
import { useRouter } from "next/navigation";
import { useState, useEffect} from "react";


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
  paidAt: string;
  note?: string | null;

  fundingSource: {
    id: string;
    name: string;
    type: "HOME_LOAN" | "CONTRIBUTOR";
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

type ExpenseDetailsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expense: Expense | null;
  onExpenseUpdated: React.Dispatch<React.SetStateAction<Expense | null>>;
};

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(value: string | Date | undefined) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}


export function ExpenseDetailsDialog({
  open,
  onOpenChange,
  expense,
  onExpenseUpdated,
}: ExpenseDetailsDialogProps) {

  const router = useRouter();
  const [currentExpense, setCurrentExpense] = useState<Expense | null>(expense);
  useEffect(() => {
    setCurrentExpense(expense);
  }, [expense]);
  if (!currentExpense) {
    return null;
  }
  function handleExpenseRefresh(updatedExpense: Expense) {
    setCurrentExpense(updatedExpense);
    onExpenseUpdated?.(updatedExpense);
    router.refresh();
  }
    const createdAt = new Date(currentExpense.createdAt);
    const updatedAt = new Date(currentExpense.updatedAt);

    const hasBeenUpdated = createdAt.getTime() !== updatedAt.getTime();
  
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            Expense Details
          </DialogTitle>

          <DialogDescription>
            View complete information about this expense.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <p className="text-sm text-zinc-500">
              Title
            </p>

            <p className="font-medium">
              {currentExpense.title}
            </p>
          </div>

          <div>
            <p className="text-sm text-zinc-500">
              Category
            </p>

            <p>
              {currentExpense.category?.name ?? "-"}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-sm text-zinc-500">
                Amount
              </p>

              <p>
                {formatCurrency(currentExpense.amount)}
              </p>
            </div>

            <div>
              <p className="text-sm text-zinc-500">
                Paid
              </p>

              <p>
                {formatCurrency(currentExpense.paidAmount)}
              </p>
            </div>

            <div>
              <p className="text-sm text-zinc-500">
                Due
              </p>

              <p>
                {formatCurrency(currentExpense.dueAmount ?? 0)}
              </p>
            </div>
          </div>

          <div>
            <p className="text-sm text-zinc-500">
              Notes
            </p>

            <p>
              {currentExpense.note || "-"}
            </p>
          </div>
          <div className="border-t pt-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-medium">
                  Payment History
                </h3>
                <p className="text-sm text-muted-foreground">
                  Payments recorded for this expenses.
                </p>
              </div>
              <AddExpensePaymentDialog
                  expenseId={currentExpense.id}
                  remainingDue={currentExpense.dueAmount ?? 0} 
                  onPaymentAdded={(updatedExpense) => {
                    handleExpenseRefresh(updatedExpense as Expense);
                  }}/>
            </div>
            {!currentExpense.payments || currentExpense.payments.length === 0 ? (
              <div className="rounded-md border-dashed p-4 text-center text-sm text-muted-foreground">
                No payments recorded yet.
              </div>
            ) : (
              <div className="space-y-3">
                {currentExpense.payments.map((payment) => (
                  <div key={payment.id} className="rounded-lg border p-3">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-medium">
                          {payment.fundingSource.name}
                        </p>

                        <p className="text-sm text-muted-foreground">
                          {payment.fundingSource.type === "HOME_LOAN" ? "Home Loan" : "Contributor"}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <EditExpensePaymentDialog 
                          payment={payment}
                          onPaymentUpdated={(updatedExpense) => handleExpenseRefresh(updatedExpense as Expense)}
                        />
                        <DeleteExpensePaymentButton
                            paymentId={payment.id}
                            paymentAmount={payment.amount}
                            fundingSourceName={payment.fundingSource.name}
                            onPaymentDeleted={(updatedExpense) => handleExpenseRefresh(updatedExpense as Expense)}
                          />
                        
                      </div>

                      <p className="font-semibold">
                        {formatCurrency(payment.amount)}
                      </p>
                    </div>
                    <div className="mt-2 text-sm text-muted-foreground">
                      {formatDate(payment.paidAt)}
                    </div>
                    {payment.note && (
                      <p className="mt-2 text-sm">
                        {payment.note}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="border-t pt-4 space-y-2 text-sm text-muted-foreground">
            <div>
                Created On:{" "}
                 {formatDate(currentExpense.createdAt)}
            </div>

            {hasBeenUpdated && (
             <div>
              Last Updated:{" "}
             {formatDate(currentExpense.updatedAt)}
                </div>
                )}
            </div>
          <div className="flex justify-end gap-2 border-t pt-4">
            <EditExpenseDialog expense={currentExpense} 
                onUpdated={onExpenseUpdated} />

            <DeleteExpenseButton
                expenseId={currentExpense.id}
                onDeleted={() => onOpenChange(false)}
            />
            </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}