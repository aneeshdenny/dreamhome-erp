import {
  FinancialOverview,
  type OverviewProps,
} from "@/components/financial-overview";
export default async function Reports({ searchParams }: OverviewProps) {
  return <FinancialOverview filters={await searchParams} detailed />;
}
