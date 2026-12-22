"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

type DeleteExpensePaymentButtonProps = {
  paymentId: string;
  paymentAmount: number;
  fundingSourceName: string;
  onPaymentDeleted: (updatedExpense: unknown) => void;
};

export function DeleteExpensePaymentButton({
  paymentId,
  paymentAmount,
  fundingSourceName,
  onPaymentDeleted,
}: DeleteExpensePaymentButtonProps) {
  const [open, setOpen] = useState(false);
  const [isDeleting, setIsDeleting] =
    useState(false);

  async function handleDelete() {
    try {
      setIsDeleting(true);

      const response = await fetch(
        `/api/expense-payments/${paymentId}`,
        {
          method: "DELETE",
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message ?? "Failed to delete payment"
        );
      }

      onPaymentDeleted(result.data);
      setOpen(false);
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Failed to delete payment"
      );
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={setOpen}
    >
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Delete payment"
        >
          <Trash2 className="h-4 w-4 text-destructive" />
        </Button>
      </AlertDialogTrigger>

      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Delete this payment?
          </AlertDialogTitle>

          <AlertDialogDescription>
            This will archive the payment of ₹
            {paymentAmount.toLocaleString("en-IN")} from{" "}
            {fundingSourceName}. The expense paid and
            due amounts will be recalculated
            automatically. An administrator can restore it.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>
            Cancel
          </AlertDialogCancel>

          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              handleDelete();
            }}
            disabled={isDeleting}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isDeleting
              ? "Deleting..."
              : "Delete Payment"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}