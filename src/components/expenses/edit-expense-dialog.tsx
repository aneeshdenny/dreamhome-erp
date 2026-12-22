"use client";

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
import { title } from "process";

import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Edit } from "lucide-react";

type ExpenseCategory = {
    id: string;
    name: string;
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
};

type EditExpenseDialogProps = {
    expense: Expense;
    onUpdated?: (expense: Expense) => void;
};


export function EditExpenseDialog({expense, onUpdated}: EditExpenseDialogProps) {
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState(
    expense.categoryId ?? ""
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
        amount: Number(formData.get("amount")),
        paidAmount: Number(formData.get("paidAmount")),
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
        alert("failed to update expense");
        return;
    }
    const result = await response.json();

  

    if(onUpdated) {
      onUpdated(result.data);
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Edit
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Expense</DialogTitle>
          <DialogDescription>
            Update this construction expense.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor={`title-${expense.id}`}>Title</Label>
            <Input
              id={`title-${expense.id}`}
              name="title"
              defaultValue={expense.title}
              required
            />
          </div>

          <div className="grid gap-2">
            <Label>Category</Label>

            <Select
              value={selectedCategoryId}
              onValueChange={setSelectedCategoryId}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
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
            <Label htmlFor={`amount-${expense.id}`}>Amount</Label>
            <Input
              id={`amount-${expense.id}`}
              name="amount"
              type="number"
              defaultValue={expense.amount}
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor={`paidAmount-${expense.id}`}>Paid Amount</Label>
            <Input
              id={`paidAmount-${expense.id}`}
              name="paidAmount"
              type="number"
              defaultValue={expense.paidAmount}
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor={`note-${expense.id}`}>Notes</Label>
            <Textarea
              id={`note-${expense.id}`}
              name="note"
              defaultValue={expense.note ?? ""}
            />
          </div>

          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Save Changes"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}