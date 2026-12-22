"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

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

type DeleteExpenseButtonProps = {
    expenseId: string;
    onDeleted?: () => void;
}

export function DeleteExpenseButton({
    expenseId,
    onDeleted,
}: DeleteExpenseButtonProps) {
    const router = useRouter();
    const [isDeleting, setIsDeleting] = useState(false);

    async function handleDelete() {
        try {
            setIsDeleting(true);

            const response = await fetch(
                `/api/expenses/${expenseId}`,
                {
                    method: "DELETE",
                }
            );
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.message ?? "Failed to delete expense");
            }

            router.refresh();

            if(onDeleted) {
                onDeleted();
            }

        } catch (error) {
            console.error(error);
            alert("failed to delete expense");
        } finally {
            setIsDeleting(false);
        }
    }

    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button
                    variant="destructive"
                    size="sm"
                >
                    Delete
                </Button>
                </AlertDialogTrigger>

                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>
                                Delete Expense?
                            </AlertDialogTitle>

                        <AlertDialogDescription>
                            An administrator can restore this expense.
                            The expense, attached receipts, payments and related contributions
                            will be archived.
                        </AlertDialogDescription>
                    </AlertDialogHeader>

                    <AlertDialogFooter>
                        <AlertDialogCancel>
                            Cancel
                        </AlertDialogCancel>

                    <AlertDialogAction
                        onClick={handleDelete}
                        disabled={isDeleting}
                    >
                        {isDeleting
                        ? "Deleting..."
                        : "Delete Expense"}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}