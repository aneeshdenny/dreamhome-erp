import Link from "next/link";
import { FinancePage, Ledger, Panel, Totals } from "@/components/finance";
import { formatCurrency } from "@/lib/formatters";
import { contributionLedger } from "@/services/finance/service";

export const dynamic = "force-dynamic";

export default async function ContributionsPage() {
  const rows = await contributionLedger();
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.name, (totals.get(row.name) ?? 0) + row.amount);
  return <FinancePage title="Contributions" intro="Family payments toward construction expenses. Loan-funded payments are excluded.">
    <Panel title="Record a contribution">
      <p className="text-sm">Add a contributor in <Link className="underline" href="/funding-sources">Funding Sources</Link>, then open an <Link className="underline" href="/expenses">expense</Link> and record a payment from that contributor.</p>
    </Panel>
    <Totals values={{"Total contributed": rows.reduce((sum,r) => sum + r.amount, 0)}} />
    <Panel title="By contributor name">
      <Ledger labels={["Contributor","Total"]} rows={Array.from(totals, ([id,amount]) => ({id,cells:[id,formatCurrency(amount)]}))} />
    </Panel>
    <Panel title="Payment history">
      <Ledger labels={["Date","Contributor","Expense","Record","Amount"]} rows={rows.map(r => ({
        id:r.id, cells:[r.date.toLocaleDateString("en-IN"),r.name,r.expense,r.legacy ? "Legacy" : "Payment",formatCurrency(r.amount)]
      }))} />
    </Panel>
  </FinancePage>;
}
