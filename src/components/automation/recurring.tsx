import { T } from "@/components/mobile/language";
import Link from "next/link";
import { Field, Panel, Ledger } from "@/components/finance";
import { Select } from "@/components/site/controls";
import { prisma } from "@/lib/prisma";
import { formatCurrency as money } from "@/lib/formatters";
import { iso, today } from "@/services/site/common";
import { day } from "@/services/finance/report";
import { Action, hint, link, Pager, pageSize, type Options } from "./controls";

function Dates() {
  return (
    <>
      <Field
        label="First due date"
        type="date"
        required
        name="starts"
        defaultValue={today()}
      />
      <Field label="Last due date (optional)" type="date" name="ends" />
    </>
  );
}
export async function Recurring({
  projectId,
  categories,
  page,
  state,
}: {
  projectId: string;
  categories: Options;
  page: number;
  state?: string;
}) {
  const open = state === "due";
  const where = {
    rule: { projectId, ...(open ? { loanId: { not: null } } : {}) },
    ...(open ? { paymentId: null, skipped: false } : {}),
  };
  const [loans, rules, events, count] = await Promise.all([
    prisma.loan.findMany({
      where: { projectId },
      include: {
        payments: { where: { occurrence: null }, orderBy: { paidAt: "desc" } },
      },
      orderBy: { title: "asc" },
    }),
    prisma.recurringRule.findMany({
      where: { projectId },
      orderBy: [{ active: "desc" }, { nextDate: "asc" }],
    }),
    prisma.occurrence.findMany({
      where,
      orderBy: [{ due: open ? "asc" : "desc" }, { id: "asc" }],
      take: pageSize,
      skip: (page - 1) * pageSize,
      include: {
        rule: true,
        payment: true,
        expense: { select: { deletedAt: true, dueAmount: true } },
      },
    }),
    prisma.occurrence.count({ where }),
  ]);
  const url = "/automation?view=recurring";
  return (
    <>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Recurring expense">
          <p className={hint}>
            <T text="Each due date creates an unpaid bill. Past dates are included, up to 60 entries per schedule per run." />
          </p>
          <Action
            projectId={projectId}
            kind="schedule"
            label="Schedule expense"
          >
            <Field label="Title" name="title" required maxLength={120} />
            <Field
              label="Amount (₹)"
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              required
            />
            <Select
              label="Repeat"
              name="frequency"
              value="monthly"
              options={[
                { id: "monthly", name: "Monthly" },
                { id: "weekly", name: "Weekly" },
              ]}
            />
            <Select
              label="Category"
              name="categoryId"
              required={false}
              empty="Automatic"
              options={categories}
            />
            <Dates />
          </Action>
        </Panel>
        <Panel title="Monthly EMI">
          <p className={hint}>
            <T text="Generates instalments due. Record a matching repayment in" />{" "}
            <Link className={link} href="/loans">
              <T text="Loans" />
            </Link>{" "}
            <T text="or link an existing payment below." />
          </p>
          {loans.length ? (
            <Action projectId={projectId} kind="schedule" label="Schedule EMI">
              <Select
                label="Loan"
                name="loanId"
                options={loans.map((l) => ({
                  id: l.id,
                  name:
                    l.title + (l.emiAmount ? " · " + money(l.emiAmount) : ""),
                }))}
              />
              <Field
                label="EMI (₹)"
                name="amount"
                type="number"
                min="0.01"
                step="0.01"
                placeholder="Use saved EMI"
              />
              <input name="frequency" type="hidden" value="monthly" />
              <Dates />
            </Action>
          ) : (
            <Link href="/loans" className={link}>
              <T text="Add a loan first" />
            </Link>
          )}
        </Panel>
      </div>
      <Panel title="Schedules">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className={hint}>
            <T text="Monthly bills retain their original day, using the last day in shorter months. Resume skips paused dates." />
          </p>
          <Action
            projectId={projectId}
            kind="generate"
            label="Generate due entries"
            compact
          />
        </div>
        <Ledger
          labels={[
            "Schedule",
            "Interval",
            "Amount",
            "Ends",
            "Next due",
            "Action",
          ]}
          rows={rules.map((r) => {
            const ended = r.ends && r.nextDate > r.ends;
            return {
              id: r.id,
              cells: [
                r.title,
                r.weekly ? "Weekly" : "Monthly",
                money(r.amount),
                r.ends ? iso(r.ends) : "—",
                ended ? "Ended" : r.active ? iso(r.nextDate) : "Paused",
                !ended && (
                  <Action
                    key="switch"
                    projectId={projectId}
                    id={r.id}
                    kind={r.active ? "pause" : "resume"}
                    label={r.active ? "Pause" : "Resume"}
                  />
                ),
              ],
            };
          })}
        />
      </Panel>
      <Panel title="Generated bills and instalments">
        <div className="flex gap-4">
          <Link href={url} className={open ? link : "text-sm font-semibold"}>
            <T text="All entries" />
          </Link>
          <Link
            href={url + "&state=due"}
            className={open ? "text-sm font-semibold" : link}
          >
            <T text="Open EMIs" />
          </Link>
        </div>
        <Ledger
          labels={["Due", "Title", "Scheduled", "Status", "Action"]}
          rows={events.map((e) => {
            const options =
              loans
                .find((l) => l.id === e.rule.loanId)
                ?.payments.filter((p) => p.amount.eq(e.rule.amount))
                .map((p) => ({
                  id: p.id,
                  name:
                    day(p.paidAt) +
                    " · " +
                    money(p.amount) +
                    " · " +
                    (p.reference || p.id.slice(-6)),
                })) ?? [];
            const props = { projectId, id: e.id };
            return {
              id: e.id,
              cells: [
                iso(e.due),
                e.rule.title,
                money(e.rule.amount),
                e.expense
                  ? e.expense.deletedAt
                    ? "Archived"
                    : e.expense.dueAmount?.isZero()
                      ? "Paid"
                      : money(e.expense.dueAmount ?? e.rule.amount) + " due"
                  : e.skipped
                    ? "Skipped"
                    : e.payment
                      ? "Paid " + day(e.payment.paidAt)
                      : "Due",
                e.expense ? (
                  <Link
                    key="expense"
                    className={link}
                    href={"/expenses?q=" + encodeURIComponent(e.rule.title)}
                  >
                    <T text="Expenses" />
                  </Link>
                ) : e.payment ? (
                  <Action
                    key="unlink"
                    {...props}
                    kind="unlink"
                    label="Unlink"
                  />
                ) : e.skipped ? (
                  <Action
                    key="reopen"
                    {...props}
                    kind="reopen"
                    label="Reopen"
                  />
                ) : (
                  <div key="open" className="grid justify-items-end gap-2">
                    {options.length ? (
                      <Action {...props} kind="link" label="Link repayment">
                        <Select
                          label="Equal repayment"
                          options={options}
                          name="paymentId"
                        />
                      </Action>
                    ) : (
                      <Link href="/loans" className={link}>
                        <T text="Record repayment" />
                      </Link>
                    )}
                    <Action
                      {...props}
                      kind="skip"
                      label="Skip"
                      confirmText="Skip this instalment and stop reminders for it?"
                    />
                  </div>
                ),
              ],
            };
          })}
        />
        <Pager
          url={url + (open ? "&state=due" : "")}
          count={count}
          page={page}
        />
      </Panel>
    </>
  );
}
