"use client";
import { T, useT } from "@/components/mobile/language";
import { AssignmentFields } from "./assignment-fields";

import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";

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

type ExpenseCategory = {
  id: string;
  name: string;
};

import type { Expense } from "./types";
type EditExpenseDialogProps = {
  expense: Expense;
  onUpdated?: (expense: Expense) => void;
};

export function EditExpenseDialog({
  expense,
  onUpdated,
}: EditExpenseDialogProps) {
  const t = useT();

  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState(
    expense.categoryId ?? "",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    async function loadCategories() {
      const response = await fetch("/api/expense-categories");
      const result = await response.json();

      setCategories(result.data ?? []);
    }

    loadCategories();
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const payload = {
      title: String(formData.get("title")),
      categoryId: selectedCategoryId,
      vendorId: formData.get("vendorId"),
      stageId: formData.get("stageId"),
      dueDate: formData.get("dueDate"),
      amount: Number(formData.get("amount")),
      note: String(formData.get("note") ?? ""),
    };

    setIsSubmitting(true);

    const response = await fetch(`/api/expenses/${expense.id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    setIsSubmitting(false);

    if (!response.ok) {
      alert((await response.json()).message ?? "Failed to update expense");
      return;
    }
    const result = await response.json();

    if (onUpdated) {
      onUpdated(result.data);
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setSelectedCategoryId(expense.categoryId ?? "");
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <T text="Edit" />
        </Button>
      </DialogTrigger>

      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            <T text="Edit Expense" />
          </DialogTitle>
          <DialogDescription>
            <T text="Update this construction expense." />
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="grid gap-4 py-4">
          <AssignmentFields expense={expense} />
          <div className="grid gap-2">
            <Label htmlFor={`title-${expense.id}`}>
              <T text="Title" />
            </Label>
            <Input
              id={`title-${expense.id}`}
              name="title"
              defaultValue={expense.title}
              required
            />
          </div>

          <div className="grid gap-2">
            <Label>
              <T text="Category" />
            </Label>

            <Select
              value={selectedCategoryId}
              onValueChange={setSelectedCategoryId}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("Select category")} />
              </SelectTrigger>

              <SelectContent>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label htmlFor={`amount-${expense.id}`}>
              <T text="Amount" />
            </Label>
            <Input
              id={`amount-${expense.id}`}
              name="amount"
              type="number"
              min={expense.paidAmount || 0.01}
              step="0.01"
              defaultValue={expense.amount}
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor={`paidAmount-${expense.id}`}>
              <T text="Paid Amount" />
            </Label>
            <Input
              id={`paidAmount-${expense.id}`}
              name="paidAmount"
              type="number"
              readOnly
              defaultValue={expense.paidAmount}
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor={`note-${expense.id}`}>
              <T text="Notes" />
            </Label>
            <Textarea
              id={`note-${expense.id}`}
              name="note"
              defaultValue={expense.note ?? ""}
            />
          </div>

          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? <T text="Saving..." /> : <T text="Save Changes" />}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
