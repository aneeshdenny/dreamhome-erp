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
  onFundingSourceUpdated: React.Dispatch<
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
  if (!fundingSource) {
    return null;
  }
  async function handleToggleStatus() {
    if(!fundingSource) {
        return;
    }
    const response = await fetch(
        `/api/funding-sources/${fundingSource.id}`,
        {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                isActive: !fundingSource?.isActive,
            }),
        }
    );

    if (!response.ok) {
        alert("Failed to update status");
        return;
    }

    const result = await response.json();
    onFundingSourceUpdated(result.data);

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
            <p className="font-medium">{fundingSource.name}</p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Type</p>
            <Badge variant="outline">
              {formatType(fundingSource.type)}
            </Badge>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Status</p>
            {fundingSource.isActive ? (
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
                {fundingSource.payments?.length ?? 0}
            </p>
          </div>

          <div className="border-t pt-4 space-y-2 text-sm text-muted-foreground">
            <div>Created On: {formatDate(fundingSource.createdAt)}</div>
            <div>Last Updated: {formatDate(fundingSource.updatedAt)}</div>
          </div>

          <div className="flex justify-end gap-2 border-t pt-4">
            <div className="contents" data-write><EditFundingSourceDialog
                fundingSource={fundingSource}
                onUpdated={(updatedFundingSource) => {
                    onFundingSourceUpdated(updatedFundingSource);
                }}
            /></div>

            <Button data-write variant="secondary" onClick={handleToggleStatus}>
                {fundingSource.isActive ? "Deactivate" : "Activate"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}