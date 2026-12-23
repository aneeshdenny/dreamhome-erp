import { T } from "@/components/mobile/language";
import { requirePage } from "@/lib/auth";
import { PaymentFields, PaymentLabel } from "@/components/payment-fields";
import {
  Field,
  FinancePage,
  Ledger,
  Panel,
  Totals,
} from "@/components/finance";
import { FinanceForm } from "@/components/finance-form";
import { formatCurrency as money } from "@/lib/formatters";
import { prisma } from "@/lib/prisma";
import { currentProject } from "@/services/finance/service";
import { balances, loanList } from "@/services/finance/loans";
import { sum, type Money } from "@/services/finance/money";
import Link from "next/link";

export const dynamic = "force-dynamic";

function Cash({
  label,
  name,
  zero = false,
  required = true,
  value,
}: {
  label: string;
  name: string;
  zero?: boolean;
  required?: boolean;
  value?: Money | null;
}) {
  return (
    <Field
      label={label + " (₹)"}
      name={name}
      type="number"
      step="0.01"
      min={zero ? "0" : "0.01"}
      required={required}
      defaultValue={value?.toString()}
    />
  );
}

function Interest() {
  return <Cash name="interest" label="Interest per lender statement" zero />;
}

export default async function LoansPage() {
  await requirePage("VIEWER");
  const project = await currentProject();
  if (!project)
    return (
      <FinancePage title="Loans" intro="Set up your project first.">
        <Link href="/settings">
          <T text="Open Settings" />
        </Link>
      </FinancePage>
    );
  const [loans, sources, people, openEmis] = await Promise.all([
    loanList(project.id),
    prisma.fundingSource.findMany({
      where: { projectId: project.id, type: "HOME_LOAN", loanId: null },
      include: {
        payments: { where: { deletedAt: null, expense: { deletedAt: null } } },
      },
    }),
    prisma.person.findMany({ orderBy: { name: "asc" } }),
    prisma.occurrence.findMany({
      where: {
        paymentId: null,
        skipped: false,
        rule: { projectId: project.id, loanId: { not: null } },
      },
      include: { rule: true },
      orderBy: { due: "asc" },
    }),
  ]);
  return (
    <FinancePage
      title="Loans"
      intro="Enter cumulative disbursements and use the interest portion from each lender statement."
    >
      <Link
        href="/planning?view=emi"
        className="inline-block font-medium text-teal-800 underline"
      >
        <T text="Calculate EMIs and compare prepayments" />
      </Link>
      <Panel title="New loan">
        <FinanceForm endpoint="/api/loans" label="Add loan">
          <input type="hidden" name="kind" value="loan" />
          <Field label="Loan name" name="title" required />
          <Cash label="Sanctioned limit" name="amount" />
          <Cash label="Already disbursed" name="disbursed" zero />
          <Field
            label="Annual interest (%)"
            name="rate"
            type="number"
            step="0.00001"
            min="0"
          />
          <Cash label="Monthly EMI" name="emi" required={false} />
        </FinanceForm>
      </Panel>
      <p className="text-sm">
        <T text="Create home loan sources and contributors in" />{" "}
        <Link className="underline" href="/funding-sources">
          <T text="Funding Sources" />
        </Link>
        <T text=". Linking assigns the source’s entire payment history to one loan." />
      </p>
      {loans.map((loan) => {
        const b = balances(loan);
        const hidden = <input type="hidden" name="loanId" value={loan.id} />;
        return (
          <Panel id={"loan-" + loan.id} key={loan.id} title={loan.title}>
            <p className="text-sm">
              <T text="Annual rate" />{" "}
              {loan.interestRate ? loan.interestRate.toString() + "%" : "—"}{" "}
              <T text="· EMI" /> {loan.emiAmount ? money(loan.emiAmount) : "—"}{" "}
              <T text="· Sources" />{" "}
              {loan.sources.map((s) => s.name).join(", ") || (
                <T text="none linked" />
              )}
            </p>
            <Totals
              values={{
                Sanctioned: loan.totalAmount,
                Disbursed: loan.disbursed,
                "Used for expenses": b.used,
                "Available funds": b.available,
                "Principal repaid": b.pending ? null : b.principal,
                "Interest paid": b.interest,
                "Outstanding principal": b.outstanding,
                "Total repayments": b.paid,
              }}
            />
            <details data-write>
              <summary className="mb-3 cursor-pointer">
                <T text="Edit rate and monthly EMI" />
              </summary>
              <FinanceForm
                key={String(loan.interestRate) + "-" + String(loan.emiAmount)}
                endpoint="/api/loans"
                label="Save terms"
              >
                {hidden}
                <input type="hidden" name="kind" value="terms" />
                <Field
                  label="Annual interest (%)"
                  name="rate"
                  type="number"
                  step="0.00001"
                  min="0"
                  max="100"
                  defaultValue={loan.interestRate?.toString()}
                />
                <Cash
                  name="emi"
                  label="Monthly EMI"
                  required={false}
                  value={loan.emiAmount}
                />
              </FinanceForm>
            </details>
            <details>
              <summary className="cursor-pointer mb-3">
                {loan.disbursed ? (
                  <T text="Update cumulative disbursement" />
                ) : (
                  <T text="Confirm disbursement to calculate balances" />
                )}
              </summary>
              <FinanceForm endpoint="/api/loans" label="Save disbursement">
                {hidden}
                <input type="hidden" name="kind" value="disburse" />
                <Cash
                  name="disbursed"
                  label="Total received to date"
                  zero
                  value={loan.disbursed}
                />
              </FinanceForm>
            </details>
            {loan.disbursed && sources.length > 0 && (
              <FinanceForm endpoint="/api/loans" label="Link source">
                {hidden}
                <input type="hidden" name="kind" value="link" />
                <label className="grid gap-2 text-sm">
                  <T text="Unlinked source and prior spending" />
                  <select
                    name="sourceId"
                    required
                    className="rounded border p-2"
                    defaultValue=""
                  >
                    <option value="" disabled>
                      <T text="Select a source" />
                    </option>
                    {sources.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} · {money(sum(s.payments))}
                      </option>
                    ))}
                  </select>
                </label>
              </FinanceForm>
            )}
            <Ledger
              labels={[
                "Paid on",
                "Contributor",
                "Method / reference",
                "Principal",
                "Interest",
                "Repayment",
              ]}
              rows={loan.payments.map((p) => ({
                id: p.id,
                cells: [
                  p.paidAt.toLocaleDateString("en-IN", { timeZone: "UTC" }),
                  p.person.name,
                  <PaymentLabel key={p.id} payment={p} />,
                  p.principal ? money(p.principal) : "Pending",
                  p.principal ? money(p.amount.minus(p.principal)) : "Pending",
                  money(p.amount),
                ],
              }))}
            />
            {loan.disbursed &&
              loan.payments
                .filter((p) => !p.principal)
                .map((p) => (
                  <FinanceForm
                    key={p.id}
                    endpoint="/api/loans"
                    label="Allocate payment"
                  >
                    {hidden}
                    <input type="hidden" name="kind" value="split" />
                    <input type="hidden" name="paymentId" value={p.id} />
                    <p>
                      {p.person.name} · {p.paidAt.toISOString().slice(0, 10)} ·{" "}
                      {money(p.amount)}
                    </p>
                    <Interest />
                  </FinanceForm>
                ))}
            {loan.disbursed && !b.pending && (
              <details>
                <summary className="mb-3 cursor-pointer">
                  <T text="Record repayment" />
                </summary>
                <FinanceForm endpoint="/api/loans" label="Save repayment">
                  {hidden}
                  <input type="hidden" name="kind" value="payment" />
                  <label className="grid gap-2 text-sm">
                    <T text="Scheduled EMI" />
                    <select
                      className="rounded border p-2"
                      name="occurrenceId"
                      defaultValue=""
                    >
                      <option value="">
                        <T text="Standalone repayment" />
                      </option>
                      {openEmis
                        .filter((e) => e.rule.loanId === loan.id)
                        .map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.due.toISOString().slice(0, 10)} ·{" "}
                            {money(e.rule.amount)}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="grid gap-2 text-sm">
                    <T text="Paid by" />
                    <select
                      name="personId"
                      className="rounded border p-2"
                      required
                      defaultValue=""
                    >
                      <option disabled value="">
                        <T text="Select contributor" />
                      </option>
                      {people.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                          {people.some(
                            (o) => o.id !== p.id && o.name === p.name,
                          )
                            ? " · " + p.id.slice(-6)
                            : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Field
                    label="Payment date"
                    name="date"
                    type="date"
                    required
                  />
                  <Cash
                    name="amount"
                    label="Total repayment"
                    value={loan.emiAmount}
                  />
                  <Interest />
                  <PaymentFields />
                </FinanceForm>
              </details>
            )}
          </Panel>
        );
      })}
    </FinancePage>
  );
}
