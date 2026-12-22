import Decimal from "decimal.js";

// These calculations are shared by the saved plan and unsaved browser previews.
export function fromProgress(billed: string, percent: string) {
  const spent = new Decimal(billed);
  return spent.mul(100).div(percent).minus(spent).toFixed(2);
}
export function costProjection(
  billed: string,
  unpaid: string,
  remaining: string,
  contingency: string,
) {
  const reserve = new Decimal(remaining).mul(contingency).div(100).toDP(2);
  const work = reserve.plus(remaining);
  return {
    reserve: reserve.toFixed(2),
    work: work.toFixed(2),
    final: work.plus(billed).toFixed(2),
    needed: work.plus(unpaid).toFixed(2),
  };
}
