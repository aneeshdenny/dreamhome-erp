import {requirePage} from "@/lib/auth"
import {
  FinancialOverview,
  type OverviewProps,
} from "@/components/financial-overview";
export default async function Home({ searchParams }: OverviewProps) {
 await requirePage("VIEWER");
  return <FinancialOverview filters={await searchParams} />;
}
