import assert from "node:assert/strict";
import { calculateEmi, type Scenario } from "../src/lib/emi";
import { D } from "../src/services/finance/money";
import {
  compare,
  defaultPlan,
  forecast,
  type Bill,
} from "../src/services/planning/budget";
import { cashFlow, distribute } from "../src/services/planning/cash-flow";
import { settle } from "../src/services/planning/settlement";

function calculate(overrides: Partial<Scenario> = {}) {
  const result = calculateEmi({
    principal: "100000",
    rate: "12",
    term: "12",
    after: "3",
    extra: "0",
    ...overrides,
  });
  assert.ok(!("error" in result));
  assert.equal(result.rows.at(-1)?.balance, 0);
  assert.equal(
    result.rows.reduce((s, r) => s + Math.round(r.principal * 100), 0),
    Math.round(Number(overrides.principal ?? 100000) * 100),
  );
  return result;
}
const regular = calculate();
assert.equal(regular.emi, 8884.88);
assert.equal(regular.rows[0].interest, 1000);
assert.equal(regular.rows.length, 12);
const early = calculate({ extra: "30000" });
assert.equal(early.rows[2].extra, 30000);
assert.ok(early.saved > 0 && early.monthsSaved > 0);
assert.equal(early.emi, regular.emi);
const zero = calculate({ rate: "0", principal: "1000", term: "3" });
assert.deepEqual(
  zero.rows.map((r) => r.payment),
  [333.33, 333.33, 333.34],
);
assert.equal(zero.interest, 0);
assert.equal(calculate({ term: "1" }).total, 101000);
assert.equal(
  calculate({ term: "240", rate: "8.5", principal: "2000000" }).emi,
  17356.46,
);
for (const overrides of [
  { principal: "0" },
  { rate: "-5" },
  { term: "481" },
  { term: "0" },
  { term: "3.5" },
  { extra: "200000" },
  { extra: "1", after: "12" },
])
  assert.ok(
    "error" in
      calculateEmi({
        principal: "100000",
        rate: "12",
        term: "12",
        after: "3",
        extra: "0",
        ...overrides,
      }),
  );

for (const [actual, threshold] of [
  [7499.99, null],
  [7500, 75],
  [9000, 90],
  [10000, 100],
  [12000, 100],
] as const)
  assert.equal(
    compare(null, "Test", new D(10000), new D(actual)).threshold,
    threshold,
  );
assert.equal(compare(null, "Test", new D(0), new D(1)).threshold, 100);
assert.equal(compare(null, "Test", null, new D(99)).threshold, null);
assert.deepEqual(
  distribute(new D("1.01"), 3).map((x) => x.toNumber()),
  [0.34, 0.34, 0.33],
);

const bill = (
  amount: number,
  paid: number,
  due: string | null,
  created = "2026-11-01",
): Bill => ({
  amount: new D(amount),
  paidAmount: new D(paid),
  createdAt: new Date(created),
  dueDate: due ? new Date(due) : null,
  categoryId: null,
  stageId: null,
});
const bills = [
  bill(120, 20, null),
  bill(300, 0, "2026-09-03"),
  bill(100, 0, "2027-01-10"),
  bill(50, 0, "2027-06-01"),
];
const start = "2026-12";
const plan = {
  ...defaultPlan,
  months: 2,
  openingCash: new D(150),
  monthlyInflow: new D(100),
  remaining: new D(100),
  contingency: new D(10),
};
const estimate = forecast(bills, [], plan, start);
assert.equal(estimate.final?.toNumber(), 680);
assert.equal(estimate.needed?.toNumber(), 660);
const flow = cashFlow({ plan, start, estimate }, bills, []);
assert.equal(flow.later.toNumber(), 50);
assert.equal(flow.immediate.toNumber(), 400);
assert.equal(flow.rows[1].month, "2027-01");
assert.equal(flow.rows[1].bills.toNumber(), 100);
assert.equal(flow.firstGap, start);
assert.equal(flow.shortfall.toNumber(), 260);
assert.equal(flow.closing.toNumber(), -260);
assert.equal(
  forecast(
    bills,
    [],
    { ...defaultPlan, progress: new D(25) },
    start,
  ).final?.toNumber(),
  2280,
);
assert.equal(forecast([], [], defaultPlan, start).final, null);
const stage = {
  ...compare("stage", "Stage", new D(200), new D(50)),
  completed: false,
};
assert.equal(
  forecast(bills, [stage], defaultPlan, start).work?.toNumber(),
  150,
);
// Three previous IST months including an idle month, minus work billed this month.
const series = [
  bill(90, 0, null, "2026-09-01"),
  bill(30, 0, null, "2026-11-30T18:29:59Z"),
  bill(10, 0, null, "2026-11-30T18:30:00Z"),
];
assert.equal(
  forecast(series, [], { ...defaultPlan, months: 3 }, start).work?.toNumber(),
  110,
);
const members = ["b", "c", "a"].map((id) => ({
  id,
  name: id,
  weight: 1,
  paid: new D(id === "a" ? "1" : "0"),
  sent: new D(0),
  received: new D(0),
}));
const split = settle(members);
assert.deepEqual(
  split.people.map((p) => p.target.toNumber()),
  [0.34, 0.33, 0.33],
);
assert.equal(split.suggestions.length, 2);
assert.equal(split.suggestions[0].amount.toNumber(), 0.33);
console.log(
  "PASS: amortization, prepayment, budget thresholds, IST forecasting, cash gaps and exact share rounding",
);
