"use client";
import { T } from "@/components/mobile/language";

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
    if (!fundingSource) {
      return;
    }
    const response = await fetch(`/api/funding-sources/${fundingSource.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        isActive: !fundingSource?.isActive,
      }),
    });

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
          <DialogTitle>
            <T text="Funding Source Details" />
          </DialogTitle>

          <DialogDescription>
            <T text="View details of this funding source." />
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <p className="text-sm text-muted-foreground">
              <T text="Name" />
            </p>
            <p className="font-medium">{fundingSource.name}</p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">
              <T text="Type" />
            </p>
            <Badge variant="outline">{formatType(fundingSource.type)}</Badge>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">
              <T text="Status" />
            </p>
            {fundingSource.isActive ? (
              <Badge>
                <T text="Active" />
              </Badge>
            ) : (
              <Badge variant="secondary">
                <T text="Inactive" />
              </Badge>
            )}
          </div>

          <div>
            <p className="text-sm text-muted-foreground">
              <T text="Payment Count" />
            </p>
            <p className="font-medium">{fundingSource.payments?.length ?? 0}</p>
          </div>

          <div className="border-t pt-4 space-y-2 text-sm text-muted-foreground">
            <div>
              <T text="Created On:" /> {formatDate(fundingSource.createdAt)}
            </div>
            <div>
              <T text="Last Updated:" /> {formatDate(fundingSource.updatedAt)}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t pt-4">
            <div className="contents" data-write>
              <EditFundingSourceDialog
                fundingSource={fundingSource}
                onUpdated={(updatedFundingSource) => {
                  onFundingSourceUpdated(updatedFundingSource);
                }}
              />
            </div>

            <Button data-write variant="secondary" onClick={handleToggleStatus}>
              {fundingSource.isActive ? (
                <T text="Deactivate" />
              ) : (
                <T text="Activate" />
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
