import { D, type Money } from "../finance/money";
import { day } from "../finance/report";
import { balances, type loanList } from "../finance/loans";
import { monthKey, type Budget, type Bill } from "./budget";

export function distribute(total: Money, count: number) {
  const paise = total.mul(100);
  const each = paise.divToInt(count);
  const extra = paise.mod(count).toNumber();
  return Array.from({ length: count }, (_, i) =>
    each.plus(i < extra ? 1 : 0).div(100),
  );
}

export function cashFlow(
  { plan, estimate, start }: Pick<Budget, "plan" | "estimate" | "start">,
  bills: Bill[],
  loans: Awaited<ReturnType<typeof loanList>>,
) {
  const costs = distribute(estimate.work ?? new D(0), plan.months);
  const rows = costs.map((work, i) => ({
    month: monthKey(start, i),
    work,
    inflow: plan.monthlyInflow,
    bills: new D(0),
    emi: new D(0),
    closing: new D(0),
  }));
  const notes: string[] = [];
  let later = new D(0),
    immediate = new D(0);
  for (const b of bills) {
    const due = b.amount.minus(b.paidAmount);
    if (due.lte(0)) continue;
    // Date-only PostgreSQL values represent the printed calendar date.
    const key = b.dueDate?.toISOString().slice(0, 7);
    if (!key || key < start) immediate = immediate.plus(due);
    const row = rows.find((r) => !key || key <= r.month);
    if (row) row.bills = row.bills.plus(due);
    else later = later.plus(due);
  }
  let funds = new D(0);
  for (const loan of loans) {
    const { available, outstanding } = balances(loan);
    if (available?.gt(0) && loan.sources.some((s) => s.isActive))
      funds = funds.plus(available);
    if (outstanding?.isZero()) continue;
    if (!loan.emiAmount?.gt(0)) {
      notes.push(
        loan.title + " has no saved EMI. Its repayments are excluded.",
      );
      continue;
    }
    let principal = outstanding;
    const rate = loan.interestRate?.div(1200);
    if (principal === null || !rate)
      notes.push(
        loan.title +
          " uses a flat EMI provision. Confirm its balance and rate for a payoff estimate.",
      );
    else if (loan.emiAmount.lte(principal.mul(rate)))
      notes.push(
        loan.title + " has an EMI too low to reduce principal at this rate.",
      );
    for (const row of rows) {
      if (principal?.isZero()) break;
      const paid = loan.payments.filter((p) =>
        day(p.paidAt).startsWith(row.month),
      );
      const recorded = paid.reduce((s, p) => s.plus(p.amount), new D(0));
      let due = D.max(0, loan.emiAmount.minus(recorded));
      if (principal !== null && rate) {
        // The balance already reflects posted principal. Only project unpaid instalments.
        const paidPrincipal = paid.reduce(
          (s, p) => s.plus(p.principal ?? 0),
          new D(0),
        );
        const interest = D.max(
          0,
          principal
            .plus(paidPrincipal)
            .mul(rate)
            .toDP(2)
            .minus(recorded.minus(paidPrincipal)),
        );
        due = D.min(due, principal.plus(interest));
        principal = principal.minus(D.max(0, due.minus(interest)));
      }
      row.emi = row.emi.plus(due);
    }
  }
  const opening = plan.openingCash.plus(plan.includeLoanFunds ? funds : 0);
  let balance = opening,
    shortfall = new D(0);
  for (const row of rows) {
    balance = balance
      .plus(row.inflow)
      .minus(row.bills)
      .minus(row.work)
      .minus(row.emi);
    row.closing = balance;
    shortfall = D.max(shortfall, balance.neg());
  }
  return {
    rows,
    funds,
    opening,
    later,
    immediate,
    shortfall,
    notes,
    firstGap: rows.find((r) => r.closing.lt(0))?.month ?? null,
    closing: balance,
  };
}
export type Flow = ReturnType<typeof cashFlow>;
