import { T } from "@/components/mobile/language";
import { ExpenseChart } from "./mobile/charts";
import { DashboardAlerts } from "./planning/alerts";
import { DueReminders } from "@/components/due-reminders";
import Link from "next/link";
import {
  ArrowRight,
  FileSpreadsheet,
  FileText,
  Wallet,
  Users,
  Landmark,
  Clock,
} from "lucide-react";
import { Ledger, Panel } from "./finance";
import { formatCurrency as money } from "@/lib/formatters";
import {
  getReport,
  percent,
  periodOf,
  type Filters,
} from "@/services/finance/report";
import type { Money } from "@/services/finance/money";

export type OverviewProps = { searchParams: Promise<Filters> };
const cash = (value: Money | null) =>
  value === null ? "Pending" : money(value);
const action =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border bg-white px-2 py-2 text-sm font-medium sm:px-3 hover:bg-zinc-100";
const empty = (
  <p className="py-4 text-sm text-zinc-500">
    <T text="No activity for these dates." />
  </p>
);

function Meter({
  value,
  color = "bg-teal-600",
}: {
  value: number;
  color?: string;
}) {
  return (
    <div
      className="h-2 overflow-hidden rounded-full bg-zinc-100"
      aria-hidden="true"
    >
      <div
        className={"h-full rounded-full " + color}
        style={{ width: Math.max(0, Math.min(100, value)) + "%" }}
      />
    </div>
  );
}

function Bars({
  rows,
  total,
}: {
  rows: { id: string; name: string; amount: Money }[];
  total: Money;
}) {
  return rows.length ? (
    <div className="max-h-72 space-y-4 overflow-y-auto pr-1">
      {rows.map((row, i) => {
        const share = percent(row.amount, total) ?? 0;
        return (
          <div key={row.id} className="space-y-2">
            <div className="flex flex-wrap justify-between gap-2 text-sm">
              <span>
                {row.name} <span className="text-zinc-500">· {share}%</span>
              </span>
              <strong>{money(row.amount)}</strong>
            </div>
            <Meter
              value={share}
              color={
                ["bg-teal-600", "bg-sky-600", "bg-indigo-500", "bg-amber-500"][
                  i % 4
                ]
              }
            />
          </div>
        );
      })}
    </div>
  ) : (
    empty
  );
}

export async function FinancialOverview({
  filters,
  detailed = false,
}: {
  filters: Filters;
  detailed?: boolean;
}) {
  const period = periodOf(filters);
  const path = detailed ? "/reports" : "/";
  if (!period)
    return (
      <main className="p-8">
        <h1 className="mb-4 font-semibold">
          <T text="Choose valid dates with the start on or before the end." />
        </h1>
        <Link href={path} className={action}>
          <T text="Reset dates" />
        </Link>
      </main>
    );
  const r = await getReport(period);
  const query = new URLSearchParams(period).toString();
  const used = r.budget ? percent(r.spent, r.budget) : null;
  const left = r.budget?.minus(r.spent);
  const months = detailed ? r.monthly : r.monthly.slice(-12);

  const due = r.items.filter((e) => e.due.gt(0));
  return (
    <main className="min-w-0 flex-1 bg-zinc-50 px-4 py-7 text-zinc-900 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-4 sm:space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {detailed ? (
                <T text="Financial reports" />
              ) : (
                <T text="Construction overview" />
              )}
            </h1>
            <p className="mt-1 text-sm text-zinc-500">
              <T text="All projects ·" /> <T text={r.label} />{" "}
              <T text="· INR" />
            </p>
          </div>
          <div className="grid w-full grid-cols-[1fr_auto_auto] gap-2 sm:flex sm:w-auto sm:flex-wrap">
            <Link
              className={action}
              href={(detailed ? "/" : "/reports") + "?" + query}
            >
              {detailed ? (
                <T text="Dashboard" />
              ) : (
                <T text="Detailed reports" />
              )}
              <ArrowRight className="hidden sm:inline" size={15} />
            </Link>
            <a className={action} href={"/api/reports?format=pdf&" + query}>
              <FileText className="hidden sm:inline" size={16} />
              PDF
            </a>
            <a className={action} href={"/api/reports?format=xlsx&" + query}>
              <FileSpreadsheet className="hidden sm:inline" size={16} />
              Excel
            </a>
          </div>
        </header>
        <form
          action={path}
          method="get"
          className="grid grid-cols-2 items-end gap-2 text-sm sm:flex sm:flex-wrap sm:gap-3"
        >
          {(["from", "to"] as const).map((key) => (
            <label key={key} className="grid gap-1 font-medium">
              {key === "from" ? <T text="From" /> : <T text="Through" />}
              <input
                className="min-w-0 rounded-lg border bg-white px-2 py-2 sm:px-3"
                type="date"
                name={key}
                defaultValue={period[key]}
              />
            </label>
          ))}
          <button className="rounded-lg bg-teal-800 px-2 sm:px-5 py-2.5 font-medium text-white hover:bg-teal-900">
            <T text="Apply dates" />
          </button>
          <Link className="px-2 py-2 text-center underline" href={path}>
            <T text="All dates" />
          </Link>
        </form>
        {!detailed && <DashboardAlerts />}
        <section className="budget-panel rounded-2xl bg-teal-950 p-4 sm:p-6 text-white">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-sm text-teal-100">
                <T text="Budget utilization · all dates" />
              </h2>
              <p className="mt-2 text-2xl font-semibold tabular-nums">
                {money(r.spent)}{" "}
                <span className="text-base font-normal text-teal-100">
                  <T text="of" />{" "}
                  {r.budget ? money(r.budget) : <T text="unassigned budget" />}
                </span>
              </p>
            </div>
            <p className="text-lg font-medium">
              {used === null ? (
                <T text="No positive budget set" />
              ) : (
                <T text={used + "% used"} />
              )}
            </p>
          </div>
          <div className="my-4">
            <Meter
              value={used ?? 0}
              color={left?.isNegative() ? "bg-orange-400" : "bg-teal-400"}
            />
          </div>
          {left && (
            <p className="text-sm text-teal-100">
              {money(left.abs())}{" "}
              {left.isNegative() ? (
                <T text="over budget" />
              ) : (
                <T text="remaining" />
              )}{" "}
              <T text="· includes unpaid expenses" />
            </p>
          )}
          <Link
            className="mt-3 inline-flex items-center gap-1 text-sm font-medium hover:underline"
            href="/planning"
          >
            <T text="Budget forecast and cash flow" />{" "}
            <ArrowRight className="hidden sm:inline" size={15} />
          </Link>
        </section>
        <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          {[
            {
              title: "Expenses",
              href: "/expenses?" + query,
              value: r.total,
              icon: Wallet,
              sub: r.items.length + " recorded",
            },
            {
              title: "Outstanding bills",
              href: "/expenses?status=open&" + query,
              value: r.due,
              icon: Clock,
              sub: money(r.paid) + " paid to date",
            },
            {
              title: "Contributions",
              href: "/contributions",
              value: r.contributed,
              icon: Users,
              sub: "Direct payments and EMIs",
            },
            {
              title: "Outstanding principal",
              href: "/loans",
              value: r.outstanding,
              icon: Landmark,
              sub: money(r.sanctioned) + " sanctioned · all dates",
            },
          ].map(({ title, value, icon: Icon, sub, href }) => (
            <Link
              href={href}
              key={title}
              className="min-w-0 rounded-xl border bg-white p-3 sm:p-4 shadow-xs transition hover:border-teal-500 hover:shadow-md"
            >
              <h2 className="flex items-center gap-2 text-sm text-zinc-600">
                <Icon size={16} className="text-teal-700" />
                <T text={title} />
              </h2>
              <p className="my-2 text-lg sm:text-2xl font-semibold tabular-nums">
                <T text={cash(value)} />
              </p>
              <p className="text-xs text-zinc-500">
                <T text={sub} />
              </p>
            </Link>
          ))}
        </div>
        <p className="text-xs leading-5 text-zinc-600">
          <T text="Dates include both endpoints in IST. Expenses use the date recorded and show current balances. Contributions and funding use payment dates." />
        </p>
        {!detailed && <DueReminders />}
        {r.pending > 0 && (
          <Link
            href="/contributions"
            className="block rounded-lg bg-amber-100 p-3 text-sm"
          >
            {r.pending}{" "}
            <T text="possible duplicate contributions excluded. Review entries →" />
          </Link>
        )}
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title="Monthly expenses">
            <p className="text-xs text-zinc-500">
              {detailed ? (
                <T text="All active months" />
              ) : (
                <T text="Last 12 active months" />
              )}{" "}
              <T text="· by date recorded" />
            </p>
            <ExpenseChart
              {...period}
              rows={months.map((m) => ({
                name: m.name,
                id: m.name,
                amount: m.amount.toNumber(),
                paid: m.paid.toNumber(),
              }))}
            />
          </Panel>
          <Panel title="Spending by category">
            <ExpenseChart
              {...period}
              category
              rows={r.categories.map((m) => ({
                name: m.name,
                id: m.id,
                amount: m.amount.toNumber(),
                paid: m.paid.toNumber(),
              }))}
            />
          </Panel>
          <Panel title="Contributor breakdown">
            <Bars rows={r.contributors} total={r.contributed} />
            <Link
              className="text-sm text-teal-800 underline"
              href="/contributions"
            >
              <T text="All contribution records" />
            </Link>
          </Panel>
          <Panel title="Loan repayment progress · all dates">
            {r.progress.length
              ? r.progress.map((l) => {
                  const pct =
                    l.principal && l.disbursed
                      ? percent(l.principal, l.disbursed)
                      : null;
                  return (
                    <div key={l.id} className="space-y-2 text-sm">
                      <div className="flex flex-wrap justify-between gap-2">
                        <strong>{l.name}</strong>
                        <span>
                          {pct !== null ? (
                            <T text={pct + "% repaid"} />
                          ) : l.outstanding === null ? (
                            <T text="Allocation pending" />
                          ) : (
                            <T text="No disbursement" />
                          )}
                        </span>
                      </div>
                      <Meter value={pct ?? 0} color="bg-indigo-500" />
                      <p className="text-xs text-zinc-600">
                        <T text="Principal repaid" />{" "}
                        <T text={cash(l.principal)} /> <T text="· Disbursed" />{" "}
                        <T text={cash(l.disbursed)} />{" "}
                        <T text="· Outstanding" />{" "}
                        <T text={cash(l.outstanding)} />
                      </p>
                    </div>
                  );
                })
              : empty}
            <Link className="text-sm text-teal-800 underline" href="/loans">
              <T text="Manage loans" />
            </Link>
          </Panel>
        </div>
        <Panel title={"Unpaid balances · " + due.length}>
          <Ledger
            labels={["Expense", "Category", "Paid", "Due"]}
            rows={due.map((e) => ({
              id: e.id,
              cells: [
                e.name,
                e.categoryId ? (
                  e.category
                ) : (
                  <T key="category" text="Uncategorized" />
                ),
                money(e.paid),
                money(e.due),
              ],
            }))}
          />
        </Panel>
        {detailed && (
          <>
            <Panel title="Category totals">
              <Ledger
                labels={["Category", "Expenses", "Paid", "Due"]}
                rows={r.categories.map((g) => ({
                  id: g.id,
                  cells: [
                    g.id === "none" ? (
                      <T key="category" text="Uncategorized" />
                    ) : (
                      g.name
                    ),
                    money(g.amount),
                    money(g.paid),
                    money(g.amount.minus(g.paid)),
                  ],
                }))}
              />
            </Panel>
            <Panel title="Family contributions">
              <Ledger
                labels={["Contributor", "Direct", "EMIs", "Total"]}
                rows={r.contributors.map((p) => ({
                  id: p.id,
                  cells: [
                    p.name,
                    money(p.direct),
                    money(p.emi),
                    money(p.amount),
                  ],
                }))}
              />
            </Panel>
            <Panel title="Payments by funding source">
              <p className="text-xs text-zinc-500">
                <T text="Only payments linked to a funding source are included." />
              </p>
              <Ledger
                labels={["Source", "Type", "Paid"]}
                rows={r.sources.map((s) => ({
                  id: s.id,
                  cells: [s.name, s.type, money(s.amount)],
                }))}
              />
            </Panel>
            <Panel title="Loan repayments in period">
              <Ledger
                labels={["Loan", "Payments including interest"]}
                rows={r.progress.map((l) => ({
                  id: l.id,
                  cells: [l.name, money(l.paid)],
                }))}
              />
            </Panel>
          </>
        )}
        <Panel title={detailed ? "Expense ledger" : "Recent expenses"}>
          <Ledger
            labels={["Recorded", "Title", "Category", "Amount"]}
            rows={r.items.slice(0, detailed ? undefined : 10).map((e) => ({
              id: e.id,
              cells: [
                e.date,
                e.name,
                e.categoryId ? (
                  e.category
                ) : (
                  <T key="category" text="Uncategorized" />
                ),
                money(e.amount),
              ],
            }))}
          />
        </Panel>
      </div>
    </main>
  );
}
