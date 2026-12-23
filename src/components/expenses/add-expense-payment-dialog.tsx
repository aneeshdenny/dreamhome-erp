"use client";
import { T, useT } from "@/components/mobile/language";
import { PaymentFields } from "@/components/payment-fields";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type FundingSource = {
  id: string;
  name: string;
  type: string;
  loanId?: string | null;
  isActive: boolean;
};

type ExpensePayment = {
  id: string;
  amount: number;
  paidAt: string | Date;
  note?: string | null;

  fundingSource: FundingSource;
};

type UpdatedExpense = {
  id: string;
  amount: number;
  paidAmount: number;
  dueAmount: number | null;
  payments?: ExpensePayment[];
};

type AddExpensePaymentDialogProps = {
  expenseId: string;
  remainingDue: number;
  onPaymentAdded?: (expense: UpdatedExpense) => void;
};

function getTodayValue() {
  return new Date().toISOString().split("T")[0];
}

export function AddExpensePaymentDialog({
  expenseId,
  remainingDue,
  onPaymentAdded,
}: AddExpensePaymentDialogProps) {
  const t = useT();

  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [fundingSources, setFundingSources] = useState<FundingSource[]>([]);
  const [fundingSourceId, setFundingSourceId] = useState("");
  const [amount, setAmount] = useState("");
  const [paidAt, setPaidAt] = useState(getTodayValue());
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }

    async function loadFundingSources() {
      const response = await fetch("/api/funding-sources");

      if (!response.ok) {
        return;
      }

      const result = await response.json();

      const activeSources = result.data.filter(
        (source: FundingSource) =>
          source.isActive && (source.type !== "HOME_LOAN" || source.loanId),
      );

      setFundingSources(activeSources);
    }

    loadFundingSources();
  }, [open]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const paymentForm = new FormData(event.currentTarget);
    const numericAmount = Number(amount);

    if (!fundingSourceId) {
      alert("Please select a funding source");
      return;
    }

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      alert("Enter a valid payment amount");
      return;
    }

    if (numericAmount > remainingDue) {
      alert("Payment amount cannot exceed the remaining due");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch("/api/expense-payments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          expenseId,
          fundingSourceId,
          amount: numericAmount,
          method: paymentForm.get("method"),
          reference: paymentForm.get("reference"),
          paidAt,
          note: note.trim() || undefined,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        alert(result.message ?? "Failed to add payment");
        return;
      }
      onPaymentAdded?.(result.data);
      setOpen(false);
      setFundingSourceId("");
      setAmount("");
      setPaidAt(getTodayValue());
      setNote("");

      router.refresh();

      // We will improve this callback after the API returns
      // the refreshed expense object.
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" disabled={remainingDue <= 0}>
          <T text="Add Payment" />
        </Button>
      </DialogTrigger>

      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            <T text="Add Payment" />
          </DialogTitle>

          <DialogDescription>
            <T text="Record a payment against this expense." />
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-md bg-muted p-3 text-sm">
          <T text="Remaining due: ₹" />
          {remainingDue.toLocaleString("en-IN")}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <PaymentFields />
          <div className="space-y-2">
            <Label>
              <T text="Funding Source" />
            </Label>

            <Select value={fundingSourceId} onValueChange={setFundingSourceId}>
              <SelectTrigger>
                <SelectValue placeholder={t("Select funding source")} />
              </SelectTrigger>

              <SelectContent>
                {fundingSources.map((source) => (
                  <SelectItem key={source.id} value={source.id}>
                    {source.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>
              <T text="Amount" />
            </Label>

            <Input
              type="number"
              min="0.01"
              max={remainingDue}
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder={t("Enter payment amount")}
              required
            />
          </div>

          <div className="space-y-2">
            <Label>
              <T text="Paid Date" />
            </Label>

            <Input
              type="date"
              value={paidAt}
              onChange={(event) => setPaidAt(event.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label>
              <T text="Notes" />
            </Label>

            <Textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={t("Optional payment note")}
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? <T text="Saving..." /> : <T text="Save Payment" />}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
