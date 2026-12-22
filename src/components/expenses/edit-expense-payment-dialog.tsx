"use client";
import {PaymentFields} from "@/components/payment-fields";

import { FormEvent, useEffect, useState } from "react";
import { Pencil } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ExpensePayment } from "./types";

type FundingSource = ExpensePayment["fundingSource"];

type EditExpensePaymentDialogProps = {
  payment: ExpensePayment;
  onPaymentUpdated: (updatedExpense: unknown) => void;
};

function formatDateForInput(dateValue: string | Date) {
  return new Date(dateValue).toISOString().split("T")[0];
}

export function EditExpensePaymentDialog({
  payment,
  onPaymentUpdated,
}: EditExpensePaymentDialogProps) {
  const [open, setOpen] = useState(false);
  const [fundingSources, setFundingSources] = useState<
    FundingSource[]
  >([]);
  const [fundingSourceId, setFundingSourceId] = useState(
    payment.fundingSource.id
  );
  const [amount, setAmount] = useState(
    String(payment.amount)
  );
  const [paidAt, setPaidAt] = useState(
    formatDateForInput(payment.paidAt)
  );
  const [note, setNote] = useState(payment.note ?? "");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }

    async function loadFundingSources() {
      try {
        const response = await fetch(
          "/api/funding-sources"
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.message ??
              "Failed to load funding sources"
          );
        }

        const sources: FundingSource[] =
          result.data ?? [];

        setFundingSources(
          sources.filter(
            (source) =>
              (source.isActive && (source.type !== "HOME_LOAN" || source.loanId)) ||
              source.id === payment.fundingSource.id
          )
        );
      } catch (error) {
        alert(
          error instanceof Error
            ? error.message
            : "Failed to load funding sources"
        );
      }
    }

    loadFundingSources();
  }, [
    open,
    payment.fundingSource.id,
  ]);

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setFundingSourceId(payment.fundingSource.id);
      setAmount(String(payment.amount));
      setPaidAt(formatDateForInput(payment.paidAt));
      setNote(payment.note ?? "");
    }
    setOpen(nextOpen);
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const paymentForm = new FormData(event.currentTarget);
    const numericAmount = Number(amount);

    if (!fundingSourceId) {
      alert("Please select a funding source");
      return;
    }

    if (
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0
    ) {
      alert(
        "Payment amount must be greater than zero"
      );
      return;
    }

    try {
      setIsSaving(true);

      const response = await fetch(
        `/api/expense-payments/${payment.id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            fundingSourceId,
            amount: numericAmount,method:paymentForm.get("method"),reference:paymentForm.get("reference"),
            paidAt,
            note,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message ?? "Failed to update payment"
        );
      }

      onPaymentUpdated(result.data);
      setOpen(false);
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Failed to update payment"
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Edit payment"
        >
          <Pencil className="h-4 w-4" />
        </Button>
      </DialogTrigger>

      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Edit Payment</DialogTitle>

            <DialogDescription>
              Update the funding source, payment
              amount, date, or notes.
            </DialogDescription>
          </DialogHeader><div className="grid gap-3"><PaymentFields payment={payment}/></div>

          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="edit-funding-source">
                Funding Source
              </Label>

              <Select
                value={fundingSourceId}
                onValueChange={setFundingSourceId}
              >
                <SelectTrigger id="edit-funding-source">
                  <SelectValue placeholder="Select a funding source" />
                </SelectTrigger>

                <SelectContent>
                  {fundingSources.map((source) => (
                    <SelectItem
                      key={source.id}
                      value={source.id}
                    >
                      {source.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="edit-payment-amount">
                Amount
              </Label>

              <Input
                id="edit-payment-amount"
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(event) =>
                  setAmount(event.target.value)
                }
                required
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="edit-paid-at">
                Paid Date
              </Label>

              <Input
                id="edit-paid-at"
                type="date"
                value={paidAt}
                onChange={(event) =>
                  setPaidAt(event.target.value)
                }
                required
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="edit-payment-note">
                Notes
              </Label>

              <Textarea
                id="edit-payment-note"
                value={note}
                onChange={(event) =>
                  setNote(event.target.value)
                }
                placeholder="Optional payment notes"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isSaving}
            >
              Cancel
            </Button>

            <Button
              type="submit"
              disabled={isSaving}
            >
              {isSaving
                ? "Saving..."
                : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}