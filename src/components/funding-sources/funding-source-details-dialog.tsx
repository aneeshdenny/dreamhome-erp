"use client";

import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useRouter } from "next/navigation";

import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { EditFundingSourceDialog } from "./edit-funding-source-dialog";


type FundingSource = {
  id: string;
  name: string;
  type: string;
  isActive: boolean;
  payments?: unknown[];
  createdAt: string | Date;
  updatedAt: string | Date;
};

type FundingSourceDetailsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fundingSource: FundingSource | null;
  onFundingSourceUpdated?: React.Dispatch<
    React.SetStateAction<FundingSource | null>
    >;
};

function formatType(type: string) {
  return type === "HOME_LOAN" ? "Home Loan" : "Contributor";
}

function formatDate(value: string | Date) {
  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function FundingSourceDetailsDialog({
  open,
  onOpenChange,
  fundingSource,
  onFundingSourceUpdated,
}: FundingSourceDetailsDialogProps) {
    const router = useRouter();
    const [currentFundingSource, setCurrentFundingSource] = 
        useState<FundingSource | null>(fundingSource);

    useEffect(() => {
        setCurrentFundingSource(fundingSource);
    }, [fundingSource]);
  if (!currentFundingSource) {
    return null;
  }
  async function handleToggleStatus() {
    if(!currentFundingSource) {
        return;
    }
    const response = await fetch(
        `/api/funding-sources/${currentFundingSource.id}`,
        {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                isActive: !currentFundingSource?.isActive,
            }),
        }
    );

    if (!response.ok) {
        alert("Failed to update status");
        return;
    }

    const result = await response.json();
    setCurrentFundingSource(result.data);
    onFundingSourceUpdated?.(result.data);

    router.refresh();
    }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Funding Source Details</DialogTitle>

          <DialogDescription>
            View details of this funding source.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <p className="text-sm text-muted-foreground">Name</p>
            <p className="font-medium">{currentFundingSource.name}</p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Type</p>
            <Badge variant="outline">
              {formatType(currentFundingSource.type)}
            </Badge>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Status</p>
            {currentFundingSource.isActive ? (
              <Badge>Active</Badge>
            ) : (
              <Badge variant="secondary">Inactive</Badge>
            )}
          </div>

          <div>
            <p className="text-sm text-muted-foreground">
                Payment Count
            </p>
            <p className="font-medium">
                {currentFundingSource.payments?.length ?? 0}
            </p>
          </div>

          <div className="border-t pt-4 space-y-2 text-sm text-muted-foreground">
            <div>Created On: {formatDate(currentFundingSource.createdAt)}</div>
            <div>Last Updated: {formatDate(currentFundingSource.updatedAt)}</div>
          </div>

          <div className="flex justify-end gap-2 border-t pt-4">
            <EditFundingSourceDialog
                fundingSource={currentFundingSource}
                onUpdated={(updatedFundingSource) => {
                    setCurrentFundingSource(updatedFundingSource);
                    onFundingSourceUpdated?.(updatedFundingSource);
                }}
            />

            <Button variant="secondary" onClick={handleToggleStatus}>
                {currentFundingSource.isActive ? "Deactivate" : "Activate"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}