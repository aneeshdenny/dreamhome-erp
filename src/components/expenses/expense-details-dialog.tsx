"use client";
import { T } from "@/components/mobile/language";
import { Receipts } from "./receipts";
import { PaymentLabel } from "@/components/payment-fields";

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
import { formatCurrency } from "@/lib/formatters";
import type { Expense } from "./types";

type ExpenseDetailsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expense: Expense | null;
  onExpenseUpdated: React.Dispatch<React.SetStateAction<Expense | null>>;
};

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
  expense: currentExpense,
  onExpenseUpdated,
}: ExpenseDetailsDialogProps) {
  const router = useRouter();
  if (!currentExpense) {
    return null;
  }
  function handleExpenseRefresh(updatedExpense: Expense) {
    onExpenseUpdated(updatedExpense);
    router.refresh();
  }
  const createdAt = new Date(currentExpense.createdAt);
  const updatedAt = new Date(currentExpense.updatedAt);

  const hasBeenUpdated = createdAt.getTime() !== updatedAt.getTime();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            <T text="Expense Details" />
          </DialogTitle>

          <DialogDescription>
            <T text="View complete information about this expense." />
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <p className="text-sm text-zinc-500">
              <T text="Title" />
            </p>

            <p className="font-medium">{currentExpense.title}</p>
          </div>

          <div>
            <p className="text-sm text-zinc-500">
              <T text="Category" />
            </p>

            <p>{currentExpense.category?.name ?? "-"}</p>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-sm text-zinc-500">
                <T text="Amount" />
              </p>

              <p>{formatCurrency(currentExpense.amount)}</p>
            </div>

            <div>
              <p className="text-sm text-zinc-500">
                <T text="Paid" />
              </p>

              <p>{formatCurrency(currentExpense.paidAmount)}</p>
            </div>

            <div>
              <p className="text-sm text-zinc-500">
                <T text="Due" />
              </p>

              <p>{formatCurrency(currentExpense.dueAmount ?? 0)}</p>
            </div>
          </div>

          <div>
            <p className="text-sm text-zinc-500">
              <T text="Notes" />
            </p>

            <p>{currentExpense.note || "-"}</p>
          </div>
          <p className="text-sm">
            <T text="Vendor:" />{" "}
            {currentExpense.vendor?.name ?? <T text="Unassigned" />}{" "}
            {currentExpense.vendor?.phone} <T text="· Stage:" />{" "}
            {currentExpense.stage?.name ?? <T text="Unassigned" />}{" "}
            <T text="· Due:" />{" "}
            {currentExpense.dueDate ? (
              new Date(currentExpense.dueDate).toISOString().slice(0, 10)
            ) : (
              <T text="No date" />
            )}
          </p>
          <Receipts expense={currentExpense} update={handleExpenseRefresh} />
          <div className="border-t pt-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-medium">
                  <T text="Payment History" />
                </h3>
                <p className="text-sm text-muted-foreground">
                  <T text="Payments recorded for this expense." />
                </p>
              </div>
              <div className="contents" data-write>
                <AddExpensePaymentDialog
                  expenseId={currentExpense.id}
                  remainingDue={currentExpense.dueAmount ?? 0}
                  onPaymentAdded={(updatedExpense) => {
                    handleExpenseRefresh(updatedExpense as Expense);
                  }}
                />
              </div>
            </div>
            {!currentExpense.payments ||
            currentExpense.payments.length === 0 ? (
              <div className="rounded-md border-dashed p-4 text-center text-sm text-muted-foreground">
                <T text="No payments recorded yet." />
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
                          {payment.fundingSource.type === "HOME_LOAN" ? (
                            <T text="Home Loan" />
                          ) : (
                            <T text="Contributor" />
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="contents" data-write>
                          <EditExpensePaymentDialog
                            payment={payment}
                            onPaymentUpdated={(updatedExpense) =>
                              handleExpenseRefresh(updatedExpense as Expense)
                            }
                          />
                        </div>
                        <div className="contents" data-admin>
                          <DeleteExpensePaymentButton
                            paymentId={payment.id}
                            paymentAmount={payment.amount}
                            fundingSourceName={payment.fundingSource.name}
                            onPaymentDeleted={(updatedExpense) =>
                              handleExpenseRefresh(updatedExpense as Expense)
                            }
                          />
                        </div>
                      </div>

                      <p className="font-semibold">
                        {formatCurrency(payment.amount)}
                      </p>
                    </div>
                    <div className="mt-2 text-sm text-muted-foreground">
                      {formatDate(payment.paidAt)}
                    </div>
                    <PaymentLabel payment={payment} />
                    {payment.note && (
                      <p className="mt-2 text-sm">{payment.note}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="border-t pt-4 space-y-2 text-sm text-muted-foreground">
            <div>
              <T text="Created On:" /> {formatDate(currentExpense.createdAt)}
            </div>

            {hasBeenUpdated && (
              <div>
                <T text="Last Updated:" />{" "}
                {formatDate(currentExpense.updatedAt)}
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 border-t pt-4">
            <div className="contents" data-write>
              <EditExpenseDialog
                expense={currentExpense}
                onUpdated={onExpenseUpdated}
              />
            </div>

            <div className="contents" data-admin>
              <DeleteExpenseButton
                expenseId={currentExpense.id}
                onDeleted={() => onOpenChange(false)}
              />
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
