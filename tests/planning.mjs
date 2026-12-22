import assert from "node:assert/strict";
import { fetch, origin } from "./session.mjs";
async function send(path, body, method = "POST") {
  return fetch(origin + "/api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
async function api(path, body, status = 200, method = body ? "POST" : "GET") {
  const res = await send(path, body, method);
  const message = await res.json();
  assert.equal(
    res.status,
    status,
    path + " " + JSON.stringify(message).slice(0, 400),
  );
  return message.data;
}
const load = () => api("planning");
const base = await load();
const projectId = base.budget.overall.id;
assert.equal(projectId, "home");
assert.equal(base.budget.overall.threshold, 90);
assert.ok(
  base.budget.alerts.some((a) => a.scope === "Stage" && a.threshold === 100),
);
assert.equal(base.budget.estimate.billed, 4910.25);
const plan = {
  kind: "plan",
  projectId,
  progress: "",
  remaining: "100.01",
  months: 3,
  contingency: 10,
  openingCash: 500,
  monthlyInflow: 50,
};
for (const invalid of [
  { months: "1.5" },
  { months: 37 },
  { progress: "50" },
  { openingCash: -1 },
  { projectId: "wrong" },
  { remaining: "", progress: 0 },
  { contingency: 110 },
]) {
  await api("planning", { ...plan, ...invalid }, 400);
}
await api("planning", plan);
const saved = await load();
assert.equal(saved.budget.estimate.work, 110.01);
assert.equal(saved.budget.estimate.final, 5020.26);
assert.equal(saved.budget.estimate.needed, 4119.71);
assert.equal(saved.flow.rows.length, 3);
assert.equal(saved.flow.rows[0].work, 36.67);
assert.equal(saved.flow.opening, 500);
assert.equal(saved.flow.funds, 1000.5);
assert.equal(saved.flow.firstGap, saved.budget.start);
await api("planning", { ...plan, includeLoanFunds: "on" });
assert.equal((await load()).flow.opening, 1500.5);
const terms = { kind: "terms", loanId: "loan", rate: "0", emi: "200" };
await api("loans", { ...terms, rate: 101 }, 400);
await api("loans", terms, 201);
assert.ok((await load()).flow.rows.some((r) => r.emi === 200));
assert.ok(
  (await (await fetch(origin + "/")).text()).includes("Forecast exceeds"),
);
const category = await api("expense-categories", { name: "Cabinetry" }, 201);
const budgets = {
  kind: "budgets",
  projectId,
  ["category-" + category.id]: "100",
};
await api("planning", budgets);
const expense = await api(
  "expenses",
  { categoryId: category.id, title: "Handles", amount: 75 },
  201,
);
let current = await load();
assert.ok(
  current.budget.alerts.some(
    (a) => a.scope === "Category" && a.threshold === 75,
  ),
);
await api("expenses/" + expense.id, undefined, 200, "DELETE");
current = await load();
assert.equal(current.budget.estimate.billed, 4910.25);
assert.ok(!current.budget.alerts.some((a) => a.scope === "Category"));
await api("planning", { ...budgets, ["category-" + category.id]: "" }, 200);
assert.equal(
  (await load()).budget.categories.find((c) => c.id === category.id).budget,
  null,
);
const source = await api(
  "funding-sources",
  { type: "CONTRIBUTOR", name: "Robin" },
  201,
);
const shares = {
  projectId,
  kind: "shares",
  "share-alex": "3",
  ["share-" + source.personId]: "1",
};
await api(
  "planning",
  { ...shares, "share-alex": 0, ["share-" + source.personId]: 0 },
  400,
);
await api("planning", shares);
const { settlement, today } = await load();
assert.equal(settlement.total, 1125.8);
assert.equal(settlement.people.length, 2);
const [row] = settlement.suggestions;
assert.equal(row.payerId, source.personId);
assert.equal(row.recipientId, "alex");
assert.equal(row.amount, 281.45);
const payment = {
  kind: "transfer",
  projectId,
  payerId: row.payerId,
  recipientId: row.recipientId,
  date: today,
  expected: row.amount,
  amount: "100",
};
await api("settlements", { ...payment, date: "9999-01-01" }, 400);
await api("settlements", { ...payment, amount: 300 }, 400);
const raced = await Promise.all([
  send("settlements", payment),
  send("settlements", payment),
]);
assert.deepEqual(raced.map((r) => r.status).sort(), [201, 409]);
const partial = (await load()).settlement;
assert.equal(partial.suggestions[0].amount, 181.45);
assert.equal(partial.history.length, 1);
await api(
  "settlements",
  { ...payment, amount: "181.45", expected: "181.45" },
  201,
);
assert.equal((await load()).settlement.suggestions.length, 0);
assert.equal((await api("dashboard/summary")).totalContributions, 1125.8);
const correction = { projectId, kind: "void", id: partial.history[0].id };
await api("settlements", correction);
await api("settlements", correction, 409);
assert.equal((await load()).settlement.suggestions[0].amount, 100);
for (const [view, text] of Object.entries({
  budget: "Budget vs actual",
  cash: "Cash flow forecast",
  settlement: "Transfer history",
  emi: "Repayment schedule",
})) {
  const page = await fetch(origin + "/planning?view=" + view);
  assert.equal(page.status, 200);
  assert.ok((await page.text()).includes(text), view);
}
assert.ok(
  (await (await fetch(origin + "/admin")).text()).includes("/api/settlements"),
);
console.log(
  "PASS: planning APIs, archives, funding, loan terms, thresholds, weighted settlements, duplicate prevention, reversals and audit history",
);
