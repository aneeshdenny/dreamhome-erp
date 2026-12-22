import {fetch} from "./session.mjs"
import assert from "node:assert/strict";
const base = "http://127.0.0.1:3192/";
async function api(path, data, expected = 200, method = data ? "POST" : "GET") {
  const response = await fetch(base + "api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const body = await response.json();
  assert.equal(response.status, expected, path + " " + JSON.stringify(body));
  return body.data;
}
const summary = () => api("dashboard/summary");
const loan = (kind, values, status = 201) =>
  api("loans", { kind, loanId: "loan", ...values }, status);
const old = await summary();
assert.equal(old.outstandingPrincipal, null);
assert.equal(old.totalContributions, 275.3);
assert.equal(old.pendingMatches, 1);
// A genuinely new payment of the same amount must not hide a legacy row.
const direct = await api(
  "expense-payments",
  { expenseId: "one", fundingSourceId: "family", amount: 50.2 },
  201,
);
assert.equal((await summary()).totalContributions, 325.5);
assert.equal((await summary()).pendingMatches, 1);
const added = direct.payments.find((p) => p.id !== "direct");
await api("expense-payments/" + added.id, undefined, 200, "DELETE");
await api("restore",{kind:"payment",id:added.id})
assert.equal((await summary()).totalContributions,325.5)
await api("expense-payments/"+added.id,undefined,200,"DELETE")
await api("contributions", { kind: "match", id: "c1", paymentId: "direct" });
await api("contributions", { kind: "import", id: "c2" });
await api("contributions", { kind: "import", id: "c2" }, 400);
assert.equal((await summary()).totalContributions, 275.3);
assert.equal((await summary()).pendingMatches, 0);
await api(
  "funding-sources/family",
  { name: "Alex", type: "HOME_LOAN" },
  400,
  "PUT",
);
await loan("disburse", { disbursed: "2500.01" }, 400);
await loan("disburse", { disbursed: "1000.50" });
await loan("split", { paymentId: "old", interest: "25.25" });
assert.equal((await summary()).outstandingPrincipal, 900.75);
const payment = {
  date: "2026-12-01",
  amount: "100.25",
  interest: "10.15",
  personId: "alex",
};
await loan("payment", { ...payment, interest: 150 }, 400);
await loan("payment", { ...payment, amount: 1200 }, 400);
await loan("payment", payment);
assert.equal((await summary()).outstandingPrincipal, 810.65);
assert.equal((await summary()).totalContributions, 375.55);
await api(
  "expense-payments",
  { expenseId: "one", fundingSourceId: "bank", amount: 1 },
  400,
);
await loan("link", { sourceId: "bank" });
const results = await Promise.all(
  ["one", "two"].map((expenseId) =>
    fetch(base + "api/expense-payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        expenseId,
        fundingSourceId: "bank",
        amount: 600.25,
      }),
    }),
  ),
);
assert.deepEqual(results.map((r) => r.status).sort(), [201, 400]);
const updated = (await results.find((r) => r.status === 201).json()).data;
const id = updated.payments.find((p) => p.fundingSourceId === "bank").id;
await api(
  "expense-payments/" + id,
  { fundingSourceId: "bank", amount: 1000.51 },
  400,
  "PUT",
);
await api(
  "expense-payments/" + id,
  { fundingSourceId: "bank", amount: 700.25 },
  200,
  "PUT",
);
assert.equal((await summary()).totalContributions, 375.55);
for (const [path, marker] of Object.entries({
  "": "810.65",
  loans: "300.25",
  contributions: "375.55",
  expenses: "Foundation",
  "funding-sources": "Bank",
  settings: "Demo",
  reports: "Roof",
})) {
  const response = await fetch(base + path);
  assert.equal(response.status, 200);
  assert.ok(
    (await response.text()).includes(marker),
    path + " missing " + marker,
  );
}
await api("expense-payments/" + id, undefined, 200, "DELETE");
await loan("loan", {
  amount: "1400.50",
  disbursed: "0",
  title: "Second loan",
  rate: "8.25",
  emi: "100",
});
await loan(
  "loan",
  { amount: "1400.555", disbursed: "0", title: "Invalid loan" },
  400,
);
console.log(
  "PASS: migration, contributions, payment splits, disbursement limits, concurrent spending and all seven pages",
);
