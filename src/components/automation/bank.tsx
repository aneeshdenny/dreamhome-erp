import { T } from "@/components/mobile/language";
import { Ledger, Panel } from "@/components/finance";
import { Select } from "@/components/site/controls";
import { prisma } from "@/lib/prisma";
import { formatCurrency } from "@/lib/formatters";
import { iso } from "@/services/site/common";
import { day } from "@/services/finance/report";
import { candidates, matches } from "@/services/automation/bank";
import Link from "next/link";
import { Action, hint, Pager, pageSize, link } from "./controls";
import { BankImport } from "./uploads";

export async function Bank({
  projectId,
  state,
  page,
}: {
  projectId: string;
  state?: string;
  page: number;
}) {
  const tab = state === "matched" || state === "ignored" ? state : "open";
  const filters = {
    open: { ignored: false, expensePaymentId: null, loanPaymentId: null },
    matched: {
      OR: [
        { loanPaymentId: { not: null } },
        { expensePaymentId: { not: null } },
      ],
    },
    ignored: { ignored: true },
  };
  const where = { projectId, ...filters[tab] };
  const [rows, count] = await Promise.all([
    prisma.bankLine.findMany({
      where,
      orderBy: [{ date: "desc" }, { id: "asc" }],
      take: pageSize,
      skip: (page - 1) * pageSize,
      include: {
        expensePayment: { include: { expense: { select: { title: true } } } },
        loanPayment: { include: { loan: { select: { title: true } } } },
      },
    }),
    prisma.bankLine.count({ where }),
  ]);
  const payments = await candidates(projectId, rows);
  const url = "/automation?view=bank&state=";
  return (
    <>
      <Panel title="Import bank debits">
        <p className={hint}>
          <T text="Choose a UTF-8 CSV up to 1 MiB and 1,000 rows. Reuse the same account label to skip repeat imports. Include date (YYYY-MM-DD or DD/MM/YYYY), description, optional reference and either debit (positive) or amount (negative for withdrawals)." />
        </p>
        <BankImport projectId={projectId} />
      </Panel>
      <Panel title="Bank reconciliation">
        <div className="flex flex-wrap gap-4">
          {Object.entries({
            open: "Unmatched",
            matched: "Matched",
            ignored: "Ignored",
          }).map(([key, name]) => (
            <Link
              key={key}
              className={key === tab ? "text-sm font-semibold" : link}
              href={url + key}
            >
              <T text={name} />
              {tab === key ? " (" + count + ")" : ""}
            </Link>
          ))}
        </div>
        <p className={hint}>
          <T text="Suggestions require the same amount within seven days. Matching references appear first. Confirm a payment to link it without changing ledger balances." />
        </p>
        <Ledger
          labels={["Date / account", "Statement", "Debit", "Payment or action"]}
          rows={rows.map((row) => {
            const options = matches(row, payments);
            const payment = row.expensePayment ?? row.loanPayment;
            const props = { bank: true, id: row.id, projectId };
            return {
              id: row.id,
              cells: [
                <div key="date">
                  {iso(row.date)}
                  <p className="text-xs text-slate-500">{row.account}</p>
                </div>,
                <div key="label" className="min-w-28 break-words">
                  {row.description}
                  <p className="text-xs">{row.reference}</p>
                </div>,
                formatCurrency(row.amount),
                <div key="actions" className="grid justify-items-end gap-2">
                  {payment ? (
                    <>
                      <span>
                        {day(payment.paidAt)} ·{" "}
                        {row.expensePayment?.expense.title ??
                          row.loanPayment?.loan.title}{" "}
                        · {payment.reference ?? payment.id.slice(-6)}
                      </span>
                      <Action {...props} kind="unmatch" label="Unmatch" />
                    </>
                  ) : row.ignored ? (
                    <Action {...props} kind="restore" label="Restore" />
                  ) : (
                    <>
                      {options.length ? (
                        <Action {...props} label="Match" kind="match">
                          <div className="w-60 text-left">
                            <Select
                              label="Select payment"
                              name="payment"
                              options={options}
                            />
                          </div>
                        </Action>
                      ) : (
                        <span className="text-slate-500">
                          <T text="No eligible payment" />
                        </span>
                      )}
                      <Action {...props} kind="ignore" label="Ignore" />
                    </>
                  )}
                </div>,
              ],
            };
          })}
        />
        <Pager url={url + tab} page={page} count={count} />
      </Panel>
    </>
  );
}
