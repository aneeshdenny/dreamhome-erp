import { T } from "@/components/mobile/language";
import { requirePage } from "@/lib/auth";
import Link from "next/link";
import { FinancePage, Ledger, Panel, Totals } from "@/components/finance";
import { FinanceForm } from "@/components/finance-form";
import { formatCurrency as money } from "@/lib/formatters";
import { contributionLedger } from "@/services/finance/service";
import { sum } from "@/services/finance/money";

export const dynamic = "force-dynamic";

export default async function ContributionsPage() {
  await requirePage("VIEWER");
  const { rows, pending, total } = await contributionLedger();
  const people = new Map(rows.map((r) => [r.person.id, r.person.name]));
  const emi = sum(rows.filter((r) => r.kind === "EMI"));
  return (
    <FinancePage
      title="Contributions"
      intro="Direct expenses and loan repayments, including interest. Loan-funded purchases are excluded."
    >
      <Totals
        values={{
          "Direct contributions": total.minus(emi),
          "EMI contributions": emi,
          "Total contributed": total,
        }}
      />
      <Link
        className="inline-block font-medium text-teal-800 underline"
        href="/planning?view=settlement"
      >
        <T text="Settle contributor shares" />
      </Link>
      <Panel title="By contributor">
        <p className="text-sm">
          <T text="Record direct payments in" />{" "}
          <Link className="underline" href="/expenses">
            <T text="Expenses" />
          </Link>{" "}
          <T text="and repayments in" />{" "}
          <Link className="underline" href="/loans">
            <T text="Loans" />
          </Link>
          .
        </p>
        <Ledger
          labels={["Name", "Direct", "EMIs", "Share", "Total"]}
          rows={Array.from(people, ([id, name]) => {
            const entries = rows.filter((r) => r.person.id === id);
            const paid = sum(entries);
            const loans = sum(entries.filter((r) => r.kind === "EMI"));
            return {
              id,
              cells: [
                name,
                money(paid.minus(loans)),
                money(loans),
                total.isZero()
                  ? "—"
                  : paid.times(100).div(total).toFixed(2) + "%",
                money(paid),
              ],
            };
          })}
        />
      </Panel>
      {pending.length > 0 && (
        <Panel title="Reconcile legacy contributions">
          <p className="text-sm">
            <T text="Possible duplicates with the same expense, contributor and amount are excluded from totals until reviewed. Import distinct entries to the payment ledger. Confirm a match only if both records describe the same payment." />
          </p>
          {pending.map((c) => (
            <div key={c.id} className="space-y-2 border-t pt-3">
              <p>
                {c.person.name} · {c.expense.title} ·{" "}
                {c.paidAt.toISOString().slice(0, 10)} · {money(c.amount)} ·{" "}
                {c.matches.length ? (
                  <T text="Possible duplicate" />
                ) : (
                  <T text="Included in totals" />
                )}
              </p>
              <FinanceForm
                endpoint="/api/contributions"
                label="Import distinct contribution"
              >
                <input type="hidden" name="id" value={c.id} />
                <input type="hidden" name="kind" value="import" />
              </FinanceForm>
              {c.matches.map((m) => (
                <FinanceForm
                  key={m.id}
                  endpoint="/api/contributions"
                  label={
                    "Match payment on " +
                    m.paidAt.toISOString().slice(0, 10) +
                    " · " +
                    m.id.slice(-6)
                  }
                >
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="kind" value="match" />
                  <input type="hidden" name="paymentId" value={m.id} />
                </FinanceForm>
              ))}
            </div>
          ))}
        </Panel>
      )}
      <Panel title="Payment history">
        <Ledger
          labels={[
            "Date",
            "Contributor",
            "Expense or loan",
            "Record",
            "Amount",
          ]}
          rows={rows.map((r) => ({
            id: r.id,
            cells: [
              r.date.toLocaleDateString("en-IN", { timeZone: "UTC" }),
              r.person.name,
              r.description,
              <T key="record" text={r.kind} />,
              money(r.amount),
            ],
          }))}
        />
      </Panel>
    </FinancePage>
  );
}
