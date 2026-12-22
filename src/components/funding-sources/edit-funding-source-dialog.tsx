"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
  isActive: boolean;
  createdAt: string | Date;
  updatedAt: string | Date;
};

type EditFundingSourceDialogProps = {
  fundingSource: FundingSource;
  onUpdated?: (fundingSource: FundingSource) => void;
};

export function EditFundingSourceDialog({
  fundingSource,
  onUpdated,
}: EditFundingSourceDialogProps) {
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [name, setName] = useState(fundingSource.name);
  const [type, setType] = useState(fundingSource.type);

  async function handleSubmit(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    const response = await fetch(
      `/api/funding-sources/${fundingSource.id}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          type,
        }),
      }
    );

    if (!response.ok) {
      alert((await response.json()).message || "Failed to update funding source");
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
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          Edit
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Edit Funding Source
          </DialogTitle>

          <DialogDescription>
            Update funding source details.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label>Name</Label>

            <Input
              value={name}
              onChange={(e) =>
                setName(e.target.value)
              }
              required
            />
          </div>

          <div className="space-y-2">
            <Label>Type</Label>

            <Select
              value={type}
              onValueChange={setType}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="HOME_LOAN">
                  Home Loan
                </SelectItem>

                <SelectItem value="CONTRIBUTOR">
                  Contributor
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            type="submit"
            className="w-full"
          >
            Save Changes
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}