import { T } from "@/components/mobile/language";
import { CostPreview } from "./preview";
import Link from "next/link";
import { ArrowUpRight, SlidersHorizontal } from "lucide-react";
import { Ledger, Panel, Field } from "@/components/finance";
import { FinanceForm } from "@/components/finance-form";
import { formatCurrency as money } from "@/lib/formatters";
import { type Budget, type Comparison } from "@/services/planning/budget";
import { type Flow } from "@/services/planning/cash-flow";
import { D, type Money } from "@/services/finance/money";
import { day } from "@/services/finance/report";
import { BudgetAlerts } from "./alerts";

const value = (n: Money | null) => (n === null ? "—" : money(n));
const monthName = (key: string) =>
  new Date(key + "-01T00:00:00Z").toLocaleDateString("en-GB", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
type Props = { budget: Budget; admin: boolean };

function PlanInputs({ budget, admin }: Props) {
  const { overall, plan, start } = budget;
  const saved = plan.updatedAt ? day(plan.updatedAt) : null;
  return (
    <div className="space-y-2">
      {saved && saved.slice(0, 7) < start && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          <T text="Last updated" /> {saved}
          <T text=". Review your opening cash and remaining months for" />{" "}
          {monthName(start)}.
        </p>
      )}
      <details className="group rounded-xl border bg-white p-4 text-sm">
        <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 font-medium text-teal-900">
          <span className="flex items-center gap-2">
            <SlidersHorizontal size={17} />
            {admin ? (
              <T text="Edit planning assumptions" />
            ) : (
              <T text="Planning assumptions" />
            )}
          </span>
          <span className="text-xs font-normal text-slate-600">
            {plan.months} <T text="months ·" />{" "}
            {saved ? (
              <>
                <T text="Saved" /> {saved}
              </>
            ) : (
              <T text="Default values" />
            )}{" "}
            <span className="ml-1 inline-block group-open:rotate-180">▾</span>
          </span>
        </summary>
        <p className="my-4 text-slate-600">
          <T text="Include this month in the time left. Enter either the cost of unbilled work or the percentage of construction completed. Leave both blank to use unfinished stage budgets or recent billing history. Contingency applies only to future work." />
        </p>
        {admin ? (
          <FinanceForm
            key={plan.updatedAt?.toISOString() ?? "default"}
            endpoint="/api/planning"
            label="Save plan"
          >
            <input type="hidden" name="projectId" value={overall.id!} />
            <input type="hidden" name="kind" value="plan" />
            <Field
              name="months"
              label="Months left (1–36)"
              type="number"
              min="1"
              max="36"
              required
              defaultValue={plan.months}
            />
            <Field
              name="contingency"
              label="Contingency (%)"
              type="number"
              step=".01"
              min="0"
              max="100"
              required
              defaultValue={plan.contingency.toString()}
            />
            <Field
              name="remaining"
              label="Unbilled work (₹)"
              type="number"
              step=".01"
              min="0"
              defaultValue={plan.remaining?.toString()}
              placeholder="Automatic"
            />
            <Field
              name="progress"
              label="Work completed (%)"
              type="number"
              step=".01"
              min=".01"
              max="100"
              defaultValue={plan.progress?.toString()}
              placeholder="Automatic"
            />
            <Field
              name="openingCash"
              label="Cash on hand today (₹)"
              type="number"
              min="0"
              step=".01"
              required
              defaultValue={plan.openingCash.toString()}
            />
            <Field
              name="monthlyInflow"
              label="Expected inflow each month (₹)"
              type="number"
              min="0"
              step=".01"
              required
              defaultValue={plan.monthlyInflow.toString()}
            />
            <label className="flex items-center gap-2 sm:col-span-2">
              <input
                type="checkbox"
                name="includeLoanFunds"
                defaultChecked={plan.includeLoanFunds}
              />{" "}
              <T text="Add unused disbursements from linked, active loan sources to opening cash. Exclude these from cash on hand." />
            </label>
          </FinanceForm>
        ) : (
          <p>
            <T text="Remaining estimate" /> {value(plan.remaining)}{" "}
            <T text="· Completion" />{" "}
            {plan.progress ? plan.progress.toString() + "%" : "—"}{" "}
            <T text="· Reserve" /> {plan.contingency.toString()}
            <T text="% · Cash" /> {money(plan.openingCash)}{" "}
            <T text="· Monthly inflow" /> {money(plan.monthlyInflow)}{" "}
            <T text="· Loan funds" />{" "}
            {plan.includeLoanFunds ? (
              <T text="included" />
            ) : (
              <T text="excluded" />
            )}
          </p>
        )}
      </details>
    </div>
  );
}

function Headline({ values }: { values: [string, string][] }) {
  return (
    <dl className="budget-panel grid gap-5 rounded-2xl p-6 text-white sm:grid-cols-3">
      {values.map(([label, n]) => (
        <div className="min-w-0" key={label}>
          <dt className="mb-2 text-sm text-teal-100">
            <T text={label} />
          </dt>
          <dd className="break-words text-2xl font-semibold">{n}</dd>
        </div>
      ))}
    </dl>
  );
}

function ComparisonList({
  rows,
  title,
  total,
}: {
  rows: Comparison[];
  title: string;
  total: Money | null;
}) {
  const allocated = rows.reduce((s, r) => s.plus(r.budget ?? 0), new D(0));
  const gap = total?.minus(allocated);
  return (
    <Panel title={title}>
      {title !== "Project" && (
        <p className="text-sm text-slate-600">
          {money(allocated)} <T text="allocated" />
          {gap ? (
            <>
              {" "}
              · {money(gap.abs())}{" "}
              <T text={gap.lt(0) ? "above project budget" : "unallocated"} />
            </>
          ) : (
            ""
          )}
        </p>
      )}
      {rows.length === 0 && (
        <p>
          <T text="No entries yet." />
        </p>
      )}
      {rows.map((row) => (
        <div key={row.id ?? "unassigned"} className="space-y-2 border-t pt-3">
          <div className="flex flex-wrap justify-between gap-2">
            <span className="font-medium">
              {row.id ? row.name : <T text={row.name} />}
            </span>
            <span>
              {money(row.actual)}{" "}
              <span className="text-slate-500">/ {value(row.budget)}</span>
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className={
                "h-full rounded-full " +
                (row.threshold === 100
                  ? "bg-rose-600"
                  : row.threshold
                    ? "bg-amber-500"
                    : "bg-teal-600")
              }
              style={{
                width:
                  Math.min(100, row.used ?? (row.threshold ? 100 : 0)) + "%",
              }}
            />
          </div>
          <p className="text-xs text-slate-600">
            {row.used !== null ? (
              <>
                {row.used}
                <T text="% used" /> ·{" "}
              </>
            ) : (
              ""
            )}
            {row.variance ? (
              <>
                {money(row.variance.abs())}{" "}
                <T text={row.variance.lt(0) ? "over" : "left"} />
              </>
            ) : (
              <T text="No budget set" />
            )}
          </p>
        </div>
      ))}
    </Panel>
  );
}

export function BudgetView({ budget, admin }: Props) {
  const { estimate: e, overall, stages, categories } = budget;
  const headroom =
    e.final && overall.budget ? overall.budget.minus(e.final) : null;
  const editable = categories.filter((r) => r.id !== null);
  return (
    <>
      <Headline
        values={
          e.final === null
            ? [
                ["Billed to date", money(e.billed)],
                ["Unpaid bills", money(e.unpaid)],
                [
                  overall.variance?.lt(0) ? "Over budget" : "Budget left today",
                  value(overall.variance?.abs() ?? null),
                ],
              ]
            : [
                ["Forecast at completion", value(e.final)],
                ["Still to pay for construction", value(e.needed)],
                [
                  headroom?.lt(0)
                    ? "Projected overrun"
                    : "Projected budget left",
                  value(headroom?.abs() ?? null),
                ],
              ]
        }
      />
      <BudgetAlerts budget={budget} />
      <PlanInputs budget={budget} admin={admin} />
      <Panel title="Cost forecast">
        <p className="text-slate-600">
          <T text={e.method} />{" "}
          {e.final === null ? (
            <T text="The totals above show recorded bills only." />
          ) : (
            <T text="Construction costs exclude loan repayments." />
          )}
        </p>
        {e.final !== null && (
          <dl className="grid grid-cols-2 gap-4 border-y py-4 lg:grid-cols-4">
            {Object.entries({
              "Billed to date": e.billed,
              "Unpaid within billed": e.unpaid,
              "Future work": e.base,
              Contingency: e.reserve,
            }).map(([label, n]) => (
              <div key={label}>
                <dt className="text-xs text-slate-600">
                  <T text={label} />
                </dt>
                <dd className="mt-1 text-lg font-semibold">{value(n)}</dd>
              </div>
            ))}
          </dl>
        )}
        <CostPreview
          billed={e.billed.toString()}
          unpaid={e.unpaid.toString()}
          contingency={budget.plan.contingency.toString()}
          budget={overall.budget?.toString() ?? null}
        />
        <Link
          className="inline-flex items-center gap-1 font-medium text-teal-800"
          href="/planning?view=cash"
        >
          <T text="View monthly funding needs" /> <ArrowUpRight size={16} />
        </Link>
      </Panel>
      <div>
        <h2 className="text-xl font-semibold">
          <T text="Budget vs actual" />
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          <T text="All active bills, including unpaid balances. Categories and stages group the same expenses. Alerts appear at 75%, 90% and 100%." />
        </p>
      </div>
      <ComparisonList title="Project" rows={[overall]} total={null} />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <ComparisonList
            title="By category"
            rows={categories}
            total={overall.budget}
          />
          {admin && (
            <>
              <Link
                href="/settings"
                className="block text-sm text-teal-800 underline"
              >
                <T text="Manage project budget and categories" />
              </Link>
              {!!editable.length && (
                <details className="rounded-xl border bg-white p-4">
                  <summary className="cursor-pointer font-medium text-teal-800">
                    <T text="Edit category budgets" />
                  </summary>
                  <p className="my-3 text-sm">
                    <T text="Enter rupees. Blank removes a limit. Zero flags any spending." />
                  </p>
                  <FinanceForm
                    key={editable.map((c) => c.id + ":" + c.budget).join(",")}
                    endpoint="/api/planning"
                    label="Save category budgets"
                  >
                    <input type="hidden" name="projectId" value={overall.id!} />
                    <input type="hidden" name="kind" value="budgets" />
                    {editable.map((c) => (
                      <Field
                        key={c.id}
                        label={c.name + " (₹)"}
                        name={"category-" + c.id}
                        defaultValue={c.budget?.toString()}
                        min="0"
                        step=".01"
                        type="number"
                      />
                    ))}
                  </FinanceForm>
                </details>
              )}
            </>
          )}
        </div>
        <div className="min-w-0 space-y-4">
          <ComparisonList
            title="By construction stage"
            rows={stages}
            total={overall.budget}
          />
          <Link
            className="text-sm text-teal-800 underline"
            href="/construction"
          >
            <T text="View stages and budgets" />
          </Link>
        </div>
      </div>
    </>
  );
}

export function CashView({ budget, admin, flow: f }: Props & { flow: Flow }) {
  const max = f.rows.reduce(
    (v, r) => Math.max(v, Math.abs(r.closing.toNumber())),
    1,
  );
  return (
    <>
      <Headline
        values={[
          ["Opening funds", money(f.opening)],
          [
            budget.estimate.work ? "Peak funding gap" : "Gap before new work",
            money(f.shortfall),
          ],
          ["First negative month", f.firstGap ? monthName(f.firstGap) : "None"],
        ]}
      />
      <PlanInputs budget={budget} admin={admin} />
      {(!budget.estimate.work || f.notes.length > 0) && (
        <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          {!budget.estimate.work && (
            <p>
              <T text="Partial forecast. New construction work is excluded until an estimate is available." />
            </p>
          )}
          {f.notes.map((note, i) => (
            <p key={i}>{note}</p>
          ))}
          <Link className="underline" href="/loans">
            <T text="Review loans and EMI terms" />
          </Link>
        </div>
      )}
      <Panel title="Cash flow forecast">
        <p>
          <T text="Closing cash after inflows, outstanding bills, projected work and loan instalments. Negative months carry forward. The funding gap is the largest month-end shortfall." />
        </p>
        <div
          className="flex h-40 gap-2 overflow-x-auto rounded-lg bg-slate-50 px-3 pt-3"
          aria-hidden="true"
        >
          {f.rows.map((r) => (
            <div
              key={r.month}
              className="flex min-w-12 flex-1 flex-col items-center"
            >
              <div className="flex w-full flex-1 items-end justify-center border-b border-slate-300">
                {r.closing.gt(0) && (
                  <div
                    className="w-2/3 max-w-16 rounded-t bg-teal-600"
                    style={{ height: (r.closing.toNumber() / max) * 100 + "%" }}
                  />
                )}
              </div>
              <div className="flex w-full flex-1 justify-center">
                {r.closing.lt(0) && (
                  <div
                    className="w-2/3 max-w-16 rounded-b bg-rose-500"
                    style={{
                      height: (-r.closing.toNumber() / max) * 100 + "%",
                    }}
                  />
                )}
              </div>
              <p className="py-2 text-xs">
                {monthName(r.month).slice(0, 3)} {r.month.slice(2, 4)}
              </p>
            </div>
          ))}
        </div>
        <Ledger
          labels={[
            "Month",
            "Inflow",
            "Bills",
            "New work",
            "EMIs",
            "Closing cash",
          ]}
          rows={f.rows.map((r) => ({
            id: r.month,
            cells: [
              monthName(r.month),
              money(r.inflow),
              money(r.bills),
              budget.estimate.work ? money(r.work) : "—",
              money(r.emi),
              <strong
                key="cash"
                className={r.closing.lt(0) ? "text-rose-700" : "text-teal-800"}
              >
                {money(r.closing)}
              </strong>,
            ],
          }))}
        />
      </Panel>
      <Panel title="What’s included">
        <p>
          <T text="Starting this month in IST, each month receives the full expected inflow. Future work and contingency are spread evenly. Enter only cash and income still available from today." />
        </p>
        <p>
          {money(f.immediate)}{" "}
          <T text="from earlier months or undated bills is included this month." />{" "}
          {money(f.later)} <T text="in bills falls beyond this period." />
        </p>
        <p>
          {money(f.funds)} <T text="of unused funds from active linked loans" />{" "}
          {budget.plan.includeLoanFunds ? (
            <T text="is included" />
          ) : (
            <T text="is excluded" />
          )}
          <T text=". Saved EMIs are reduced by repayments already posted for each month." />
        </p>
      </Panel>
    </>
  );
}
