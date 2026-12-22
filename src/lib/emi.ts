import Decimal from "decimal.js";

// Keep calculator precision independent from application-wide decimal settings.
const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });
export type Scenario = {
  principal: string;
  rate: string;
  term: string;
  extra: string;
  after: string;
};

export function calculateEmi(input: Scenario) {
  const cash = /^\d{1,13}(\.\d{1,2})?$/;
  if (!cash.test(input.principal) || new D(input.principal).lte(0))
    return { error: "Enter a principal above zero, to the nearest paise." };
  if (!/^\d{1,3}(\.\d{1,5})?$/.test(input.rate) || new D(input.rate).gt(100))
    return { error: "Enter an annual rate from 0 to 100%." };
  if (
    !/^\d{1,3}$/.test(input.term) ||
    Number(input.term) < 1 ||
    Number(input.term) > 480
  )
    return { error: "Enter a term of 1–480 whole months." };
  if (!cash.test(input.extra || "0"))
    return {
      error:
        "Enter a non-negative extra payment with up to two decimal places.",
    };
  const n = Number(input.term);
  const principal = new D(input.principal);
  const rate = new D(input.rate).div(1200);
  const extra = new D(input.extra || 0);
  const after = Number(input.after);
  if (
    extra.gt(0) &&
    (!/^\d{1,3}$/.test(input.after) || after < 1 || after >= n)
  )
    return { error: "Choose a prepayment month before the final instalment." };
  const emi = (
    rate.isZero()
      ? principal.div(n)
      : principal.mul(rate).div(new D(1).minus(rate.plus(1).pow(-n)))
  ).toDP(2);
  if (emi.isZero() || emi.lte(principal.mul(rate).toDP(2)))
    return {
      error:
        "This instalment would not reduce the balance at paise precision. Shorten the term.",
    };
  function schedule(prepay: Decimal) {
    let balance = principal,
      interest = new D(0),
      applied = new D(0);
    const rows = [];
    for (let month = 1; month <= n && balance.gt(0); month++) {
      const charge = balance.mul(rate).toDP(2);
      const regular = month === n ? balance : D.min(balance, emi.minus(charge));
      const additional =
        month === after ? D.min(prepay, balance.minus(regular)) : new D(0);
      const reduction = regular.plus(additional);
      balance = balance.minus(reduction);
      interest = interest.plus(charge);
      applied = applied.plus(additional);
      rows.push({
        month,
        payment: charge.plus(reduction).toNumber(),
        principal: reduction.toNumber(),
        interest: charge.toNumber(),
        extra: additional.toNumber(),
        balance: balance.toNumber(),
      });
    }
    return { rows, interest, applied };
  }
  const base = schedule(new D(0));
  const active = extra.gt(0) ? schedule(extra) : base;
  if (active.applied.lt(extra))
    return {
      error:
        "The balance after that instalment is only ₹" +
        active.applied.toFixed(2) +
        ". Reduce the extra payment.",
    };
  return {
    emi: emi.toNumber(),
    interest: active.interest.toNumber(),
    total: principal.plus(active.interest).toNumber(),
    saved: base.interest.minus(active.interest).toNumber(),
    monthsSaved: base.rows.length - active.rows.length,
    rows: active.rows,
  };
}
