"use client";
import {AssignmentFields} from "./assignment-fields";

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

export function AddExpenseDialog() {
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [categories, setCategories] = useState<ExpenseCategory[]>([]);
    const [selectedCategoryId, setselectedCategoryId] = useState("");

    const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
    const [newCategoryName, setNewCategoryname] = useState("");
    const [iscreatingCategory, setIsCreatingCategory] = useState(false);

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
            categoryId: selectedCategoryId==="none"?"":selectedCategoryId,
            autoCategory:selectedCategoryId!=="none",
            vendorId:formData.get("vendorId"),stageId:formData.get("stageId"),dueDate:formData.get("dueDate"),
            amount: Number(formData.get("amount")),
            note: String(formData.get("note") ?? ""),
        };

        setIsSubmitting(true);



        const response = await fetch("/api/expenses", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
        });

        setIsSubmitting(false);

        if (!response.ok) {
            alert((await response.json()).message ?? "Failed to save expense");
            return;
        }

        setselectedCategoryId("");
        setOpen(false);
        router.refresh();
    }

    async function createCategory() {

        if (!newCategoryName.trim()) {
            return;
        }

        setIsCreatingCategory(true);

        const response = await fetch("/api/expense-categories", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                name: newCategoryName,
            }),
        });

        if(!response.ok) {
            alert("Failed to create category");
            return;
        }

        const result = await response.json();
        const newCategory = result.data;

        setCategories((currentCategories) => [
            ...currentCategories,
            newCategory,
        ]);

        setselectedCategoryId(newCategory.id);
        setNewCategoryname("");
        setCategoryDialogOpen(false);
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button>+ Add Expense</Button>
            </DialogTrigger>

            <DialogContent className="max-h-[90dvh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Add Expense</DialogTitle>
                    <DialogDescription>
                        Add a new Construction expense to the project.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="grid gap-4 py-4">
<AssignmentFields />
                    <div className="grid gap-2">
                        <Label htmlFor="title">Title</Label>
                        <Input name="title" id="title" placeholder="e.g. Cement Purchase" required />
                    </div>

                    <div className="grid gap-2">
                        <Label>Category</Label>

                        <Select value={selectedCategoryId}
                            onValueChange={(value) => {
                                if (value === "__add_new__") {
                                    setCategoryDialogOpen(true);
                                    return;
                                }

                                setselectedCategoryId(value === "auto" ? "" : value);
                            }}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="Auto-categorize from title and notes" />
                            </SelectTrigger>

                            <SelectContent>
                                <SelectItem value="auto">Auto-categorize</SelectItem>
                                <SelectItem value="none">Leave uncategorized</SelectItem>
                                {categories.map((category) => (
                                    <SelectItem key={category.id} value={category.id}>
                                        {category.name}
                                    </SelectItem>
                                ))}
                                <SelectItem value="__add_new__">
                                    + Add New Category
                                </SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="amount">Amount</Label>
                        <Input name="amount" id="amount" min="0.01" step="0.01" placeholder="0" type="number" required />
                    </div>

                    {/* <div className="grid gap-2">
                        <p className="text-sm text-zinc-500">Record payments from the expense details after saving.</p>
                    </div> */}

                    <div className="grid gap-2">
                        <Label htmlFor="note">Notes</Label>
                        <Textarea name="note" id="note" placeholder="Optional notes..." />
                    </div>

                    <Button type="submit" disabled={isSubmitting}>
                        {isSubmitting ? "Saving..." : "Save Expense"}
                    </Button>
                </form>
            </DialogContent>
            <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
                <DialogContent className="max-h-[90dvh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Add New Category</DialogTitle>
                        <DialogDescription>
                            Create a new expense category and use it for this expense.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="newCategoryName">Category Name</Label>
                            <Input 
                                id="newCategoryName"
                                value={newCategoryName}
                                onChange={(event) => setNewCategoryname(event.target.value)}
                                placeholder="e.g. Electrical"
                            />
                        </div>
                        <Button 
                            type="button"
                            onClick={createCategory}
                            disabled={iscreatingCategory}
                        >
                            {iscreatingCategory ? "Saving..." : "Save Category"}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </Dialog>
    );
}