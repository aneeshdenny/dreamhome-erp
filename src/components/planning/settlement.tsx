import { T } from "@/components/mobile/language";
import Link from "next/link";
import type { Role } from "@prisma/client";
import { Field, Ledger, Panel } from "@/components/finance";
import { FinanceForm } from "@/components/finance-form";
import { formatCurrency as money } from "@/lib/formatters";
import { sum } from "@/services/finance/money";
import type { SettlementView as Data } from "@/services/planning/settlement";

export function SettlementView({
  data,
  projectId,
  today,
  role,
}: {
  data: Data;
  projectId: string;
  today: string;
  role: Role;
}) {
  const { total, people, weight, suggestions, history, pending } = data;
  const project = <input type="hidden" name="projectId" value={projectId} />;
  const names = new Map(
    people.map((p) => [
      p.id,
      people.some((o) => o.id !== p.id && o.name === p.name)
        ? p.name + " · " + p.id.slice(-6)
        : p.name,
    ]),
  );
  return (
    <>
      <section className="budget-panel grid gap-4 rounded-2xl p-6 text-sm text-teal-100 sm:grid-cols-3">
        {Object.entries({
          "Total contributions": money(total),
          Contributors: people.length,
          "Left to settle":
            pending || !weight ? "Pending" : money(sum(suggestions)),
        }).map(([label, v]) => (
          <div key={label}>
            <T text={label} />
            <p className="mt-1 text-2xl font-semibold text-white">{v}</p>
          </div>
        ))}
      </section>
      {pending > 0 && (
        <p className="rounded-xl bg-amber-50 p-4 text-amber-900">
          <T text="Balances are provisional." />{" "}
          <Link className="underline" href="/contributions">
            <T text="Reconcile possible duplicate contributions" />
          </Link>{" "}
          <T text="before recording transfers." />
        </p>
      )}
      <Panel title="Contribution settlement">
        <p>
          <T text="Direct contributions and EMI payments count towards each share. The net paid amount includes transfers sent and subtracts transfers received. Loan-funded purchases are excluded." />
        </p>
        <Ledger
          labels={[
            "Contributor",
            "Paid",
            "Net paid",
            "Weight",
            "Target",
            "Balance",
          ]}
          rows={people.map((p) => ({
            id: p.id,
            cells: [
              names.get(p.id),
              money(p.paid),
              money(p.net),
              p.weight,
              weight ? money(p.target) : "—",
              p.balance === null ? (
                "Pending"
              ) : p.balance.isZero() ? (
                "Settled"
              ) : (
                <span
                  key="status"
                  className={
                    p.balance.lt(0)
                      ? "font-semibold text-amber-800"
                      : "font-semibold text-teal-800"
                  }
                >
                  {p.balance.lt(0) ? (
                    <T text="Pays " />
                  ) : (
                    <T text="Receives " />
                  )}
                  {money(p.balance.abs())}
                </span>
              ),
            ],
          }))}
        />
        <p className="text-slate-600">
          <T text="Everyone starts with equal weight, including active contributors with no payments." />{" "}
          <Link className="text-teal-800 underline" href="/funding-sources">
            <T text="View funding sources" />
          </Link>
        </p>
        {role === "ADMIN" && people.length > 0 && (
          <details>
            <summary className="cursor-pointer font-medium text-teal-800">
              <T text="Adjust contribution shares" />
            </summary>
            <p className="my-3">
              <T text="Use whole numbers from 0 to 10,000. Weights of 3 and 2 split costs 60% and 40%. Zero removes the target while keeping any credit. Changes recalculate all balances." />
            </p>
            <FinanceForm
              key={people.map((p) => p.id + ":" + p.weight).join(",")}
              endpoint="/api/planning"
              label="Save shares"
            >
              {project}
              <input type="hidden" name="kind" value="shares" />
              {people.map((p) => (
                <Field
                  key={p.id}
                  name={"share-" + p.id}
                  label={names.get(p.id)!}
                  type="number"
                  min="0"
                  max="10000"
                  required
                  defaultValue={p.weight}
                />
              ))}
            </FinanceForm>
          </details>
        )}
      </Panel>
      {!pending && people.length > 0 && (
        <Panel title="Suggested transfers">
          {!suggestions.length ? (
            <p>
              {weight ? (
                <T text="All contributions are balanced." />
              ) : (
                <T text="Set at least one positive weight." />
              )}
            </p>
          ) : (
            <p>
              <T text="Record only payments already made outside DreamHome. This updates balances without moving funds or changing construction expenses." />
            </p>
          )}
          {suggestions.map((row) => (
            <div
              key={row.payerId + "-" + row.recipientId}
              className="space-y-2 border-t pt-3"
            >
              <p className="font-semibold">
                {names.get(row.payerId)} → {names.get(row.recipientId)} ·{" "}
                {money(row.amount)}
              </p>
              {role !== "VIEWER" && (
                <details>
                  <summary className="mb-3 cursor-pointer text-teal-800">
                    <T text="Record completed transfer" />
                  </summary>
                  <FinanceForm
                    key={row.amount.toString()}
                    endpoint="/api/settlements"
                    label="Confirm transfer"
                  >
                    {project}
                    <input type="hidden" name="kind" value="transfer" />
                    <input type="hidden" name="payerId" value={row.payerId} />
                    <input
                      type="hidden"
                      name="recipientId"
                      value={row.recipientId}
                    />
                    <input
                      type="hidden"
                      name="expected"
                      value={row.amount.toString()}
                    />
                    <Field
                      name="amount"
                      label="Amount transferred (₹)"
                      type="number"
                      min=".01"
                      max={row.amount.toString()}
                      step=".01"
                      required
                      defaultValue={row.amount.toString()}
                    />
                    <Field
                      name="date"
                      label="Transfer date"
                      type="date"
                      required
                      max={today}
                      defaultValue={today}
                    />
                  </FinanceForm>
                </details>
              )}
            </div>
          ))}
        </Panel>
      )}
      <Panel title="Transfer history">
        <Ledger
          labels={["Date", "From", "To", "Amount", "Status"]}
          rows={history.map((t) => ({
            id: t.id,
            cells: [
              t.transferredAt.toISOString().slice(0, 10),
              names.get(t.payerId) ?? t.payer.name,
              names.get(t.recipientId) ?? t.recipient.name,
              money(t.amount),
              t.voidedAt ? (
                "Voided"
              ) : role !== "ADMIN" ? (
                "Recorded"
              ) : (
                <details key="void">
                  <summary className="cursor-pointer">
                    <T text="Recorded" />
                  </summary>
                  <FinanceForm
                    endpoint="/api/settlements"
                    label="Void transfer"
                  >
                    {project}
                    <input type="hidden" name="kind" value="void" />
                    <input type="hidden" name="id" value={t.id} />
                  </FinanceForm>
                </details>
              ),
            ],
          }))}
        />
      </Panel>
    </>
  );
}
