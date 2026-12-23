"use client";
import { T } from "@/components/mobile/language";

import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { FundingSourceDetailsDialog } from "./funding-source-details-dialog";

type FundingSource = {
  id: string;
  name: string;
  type: string;
  isActive: boolean;
  createdAt: string | Date;
  updatedAt: string | Date;
};

type FundingSourcesTableProps = {
  fundingSources: FundingSource[];
};

function formatType(type: string) {
  return type === "HOME_LOAN" ? "Home Loan" : "Contributor";
}

export function FundingSourcesTable({
  fundingSources,
}: FundingSourcesTableProps) {
  const [selectedFundingSource, setSelectedFundingSource] =
    useState<FundingSource | null>(null);

  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="p-3 text-left">
              <T text="Name" />
            </th>
            <th className="p-3 text-left">
              <T text="Type" />
            </th>
            <th className="p-3 text-left">
              <T text="Status" />
            </th>
            <th className="p-3 text-left">
              <T text="Created On" />
            </th>
          </tr>
        </thead>

        <tbody>
          {fundingSources.map((source) => (
            <tr
              id={"source-" + source.id}
              key={source.id}
              className="border-b cursor-pointer hover:bg-muted/50"
              onClick={() => {
                setSelectedFundingSource(source);
                setOpen(true);
              }}
            >
              <td className="p-3 font-medium">{source.name}</td>

              <td className="p-3">
                {formatType(source.type) === "Home Loan" ? (
                  <Badge variant="outline">
                    <T text="Home Loan" />
                  </Badge>
                ) : (
                  <Badge variant="secondary">
                    <T text="Contributor" />
                  </Badge>
                )}
              </td>

              <td className="p-3">
                {source.isActive ? (
                  <Badge>
                    <T text="Active" />
                  </Badge>
                ) : (
                  <Badge variant="secondary">
                    <T text="Inactive" />
                  </Badge>
                )}
              </td>

              <td className="p-3">
                {new Date(source.createdAt).toLocaleDateString("en-IN")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <FundingSourceDetailsDialog
        open={open}
        onOpenChange={setOpen}
        fundingSource={selectedFundingSource}
        onFundingSourceUpdated={setSelectedFundingSource}
      />
    </div>
  );
}
