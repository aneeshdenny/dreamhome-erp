import {requirePage} from "@/lib/auth"
import Link from "next/link";
import { plain } from "@/services/finance/money";
import { getFundingSources } from "@/services/funding-sources/service";
import { FundingSourcesTable } from "@/components/funding-sources/funding-sources-table";
import { AddFundingSourceDialog } from "@/components/funding-sources/add-funding-source-dialog";

export const dynamic = "force-dynamic";

export default async function FundingSourcesPage() {
 await requirePage("VIEWER");
  const fundingSources = await getFundingSources();

  const totalSources = fundingSources.length;
  const homeLoans = fundingSources.filter(
    (source) => source.type === "HOME_LOAN"
  ).length;
  const contributors = fundingSources.filter(
    (source) => source.type === "CONTRIBUTOR"
  ).length;
  const activeSources = fundingSources.filter(
    (source) => source.isActive
  ).length;

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Funding Sources
          </h1>

          <p className="text-muted-foreground">
            Manage home loan and contributor funding sources.
          </p>
        </div>

        <div className="contents" data-write><AddFundingSourceDialog /></div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Total Sources</p>
          <p className="text-2xl font-bold">{totalSources}</p>
        </div>

        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Home Loans</p>
          <p className="text-2xl font-bold">{homeLoans}</p>
        </div>

        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Contributors</p>
          <p className="text-2xl font-bold">{contributors}</p>
        </div>

        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Active</p>
          <p className="text-2xl font-bold">{activeSources}</p>
        </div>
      </div>

      <p className="text-sm">Link home loan sources in <Link href="/loans" className="underline">Loans</Link> before recording payments. Contributor labels can change without changing the underlying payer.</p>
      <FundingSourcesTable fundingSources={plain(fundingSources)} />
    </div>
  );
}