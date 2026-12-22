import {
  FinancialOverview,
  type OverviewProps,
} from "@/components/financial-overview";
export default async function Home({ searchParams }: OverviewProps) {
  return <FinancialOverview filters={await searchParams} />;
}
