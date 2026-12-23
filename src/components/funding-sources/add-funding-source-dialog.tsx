"use client";
import { T, useT } from "@/components/mobile/language";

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

export function AddFundingSourceDialog() {
  const t = useT();

  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const response = await fetch("/api/funding-sources", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name,
        type,
      }),
    });

    if (!response.ok) {
      alert("Failed to create funding source");
      return;
    }

    setOpen(false);
    setName("");
    setType("");

    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <T text="Add Funding Source" />
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            <T text="Add Funding Source" />
          </DialogTitle>

          <DialogDescription>
            <T text="Create a new funding source." />
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>
              <T text="Name" />
            </Label>

            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("Enter name")}
              required
            />
          </div>

          <div className="space-y-2">
            <Label>
              <T text="Type" />
            </Label>

            <Select value={type} onValueChange={setType}>
              <SelectTrigger>
                <SelectValue placeholder={t("Select type")} />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="HOME_LOAN">
                  <T text="Home Loan" />
                </SelectItem>

                <SelectItem value="CONTRIBUTOR">
                  <T text="Contributor" />
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button type="submit" className="w-full">
            <T text="Save" />
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
