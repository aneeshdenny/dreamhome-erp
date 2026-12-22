import {requirePage} from "@/lib/auth"
import {
  FinancialOverview,
  type OverviewProps,
} from "@/components/financial-overview";
export default async function Reports({ searchParams }: OverviewProps) {
 await requirePage("VIEWER");
  return <FinancialOverview filters={await searchParams} detailed />;
}
