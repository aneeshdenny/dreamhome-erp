import { Field, FinancePage, Ledger, Panel } from "@/components/finance";
import { FinanceForm } from "@/components/finance-form";
import { formatCurrency as money } from "@/lib/formatters";
import { prisma } from "@/lib/prisma";
import { currentProject } from "@/services/finance/service";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function LoansPage() {
  const project = await currentProject();
  const loans = project ? await prisma.loan.findMany({
    where: { projectId: project.id }, orderBy: { createdAt: "desc" },
    include: { payments: { include: { person: true }, orderBy: { paidAt: "desc" } } },
  }) : [];
  return <FinancePage title="Loans" intro="Track borrowing and repayments separately from expenses funded by a loan.">
    {!project ? <Link href="/settings" className="underline">Create a project in Settings to get started</Link> : <>
      <Panel title="New loan">
        <FinanceForm endpoint="/api/loans" label="Add loan">
          <input type="hidden" name="kind" value="loan" />
          <Field label="Loan name" name="title" required />
          <Field label="Principal (₹)" name="amount" type="number" step="0.01" min="0.01" required />
          <Field label="Annual interest (%)" name="rate" type="number" step="0.01" min="0" />
          <Field label="Monthly EMI (₹)" name="emi" type="number" step="0.01" min="0.01" />
        </FinanceForm>
      </Panel>
      {loans.length === 0 && <p>No loans recorded yet.</p>}
      {loans.map(loan => <Panel key={loan.id} title={loan.title}>
        <p className="text-sm">Principal {money(loan.totalAmount)} · Rate {loan.interestRate === null ? "—" : loan.interestRate + "%"} · EMI {loan.emiAmount === null ? "—" : money(loan.emiAmount)} · Total repayments {money(loan.payments.reduce((s,p) => s + p.amount,0))}</p>
        <Ledger labels={["Date","Paid by","Payment"]} rows={loan.payments.map(p => ({
          id:p.id, cells:[p.paidAt.toLocaleDateString("en-IN",{timeZone:"UTC"}),p.person.name,money(p.amount)]
        }))} />
        <details><summary className="mb-3 cursor-pointer text-sm font-medium">Record repayment</summary>
          <FinanceForm endpoint="/api/loans" label="Save repayment">
            <input type="hidden" name="kind" value="payment" />
            <input type="hidden" name="loanId" value={loan.id} />
            <Field label="Paid by" name="payer" required />
            <Field label="Payment date" name="date" type="date" required />
            <Field label="Amount (₹)" name="amount" type="number" min="0.01" step="0.01" required />
          </FinanceForm>
        </details>
      </Panel>)}
    </>}
  </FinancePage>;
}
