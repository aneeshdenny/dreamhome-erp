import {fetch} from "./session.mjs"
import assert from "node:assert/strict";
const base = "http://127.0.0.1:3192/";
const api = async (path, data, expected = 200, method = "POST") => {
  const result = await fetch(base + "api/" + path, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data),
  });
  const body = await result.json();
  assert.equal(result.status, expected, path + " " + JSON.stringify(body));
  return body.data;
};
const page = async (path) => {
  const response = await fetch(base + path);
  assert.equal(response.status, 200);
  return (await response.text()).split("<script>self.__next_f")[0];
};
const filtered = await page("expenses?from=2026-12-01&to=2026-12-01");
assert.ok(filtered.includes("Foundation") && !filtered.includes("Roof"));
const vendor = await api("construction", {
  kind: "vendor",
  name: "Bright Electric",
  role: "contractor",
  phone: "12345",
  trade: "Wiring",
});
assert.equal(vendor.contractor, true);
const stage = await api("construction", {
  kind: "stage",
  name: "First fix",
  budget: "500",
  status: "PLANNED",
});
await api("construction", { ...stage, kind: "stage", status: "IN_PROGRESS" });
const entry = {
  title: "Wire installation",
  amount: 750.25,
  stageId: stage.id,
  vendorId: vendor.id,
  dueDate: "2000-01-01",
};
await api("expenses", { ...entry, dueDate: "2026-02-30" }, 400);
await api("expenses", { ...entry, stageId: "missing" }, 400);
const bill = await api("expenses", entry, 201);
assert.equal(bill.vendor.name, vendor.name);
assert.equal(bill.stage.status, "IN_PROGRESS");
assert.ok((await page("construction")).includes("over budget"));
assert.ok((await page("expenses?status=overdue")).includes(entry.title));
assert.ok((await page("")).includes("overdue"));
const receipt = "api/expenses/" + bill.id + "/receipts";
const image = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+sucsAAAAASUVORK5CYII=",
  "base64",
);
async function upload(bytes, expected) {
  const form = new FormData();
  form.append(
    "receipt",
    new Blob([bytes], { type: "image/png" }),
    "receipt.png",
  );
  const result = await fetch(base + receipt, { method: "POST", body: form });
  assert.equal(result.status, expected);
  return (await result.json()).data;
}
await upload("wrong file type", 415);
await upload(Buffer.alloc(5 * 1024 * 1024 + 20000), 413);
const file = await upload(image, 201);
const url = base + receipt + "?file=" + file.id;
const download = await fetch(url);
assert.equal(download.headers.get("content-type"), "image/png");
assert.deepEqual(Buffer.from(await download.arrayBuffer()), image);
assert.equal((await fetch(url.replace(bill.id, "one"))).status, 404);
assert.ok((await page("expenses?receipt=yes")).includes(entry.title));
const payload = {
  expenseId: bill.id,
  amount: 250,
  method: "UPI",
  reference: "ref-378",
  fundingSourceId: "family",
};
await api("expense-payments", { ...payload, method: "INVALID" }, 400);
const paid = await api("expense-payments", payload, 201);
assert.equal(paid.receipts[0].id, file.id);
assert.equal(paid.payments[0].method, "UPI");
assert.ok(
  (
    await page(
      "expenses?method=UPI&q=ref-378&vendor=" +
        vendor.id +
        "&stage=" +
        stage.id,
    )
  ).includes(entry.title),
);
const today = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Kolkata",
}).format(new Date());
const edited = await api(
  "expenses/" + bill.id,
  { ...entry, dueDate: today },
  200,
  "PUT",
);
assert.equal(edited.dueAmount, 500.25);
assert.ok((await page("expenses?status=soon")).includes(entry.title));
const full = await api(
  "expense-payments/" + paid.payments[0].id,
  {
    ...payload,
    method: "BANK_TRANSFER",
    reference: "wire-123",
    amount: entry.amount,
  },
  200,
  "PUT",
);
assert.equal(full.payments[0].reference, "wire-123");
assert.equal(full.dueAmount, 0);
assert.ok(!(await page("expenses?status=soon")).includes(entry.title));
assert.ok((await page("expenses?status=paid")).includes(entry.title));
assert.equal((await fetch(url, { method: "DELETE" })).status, 200);
assert.equal((await fetch(url)).status, 404);
const second = await upload(image, 201);
await api("expenses/" + bill.id, undefined, 200, "DELETE");
assert.equal((await fetch(base + receipt + "?file=" + second.id)).status, 404);
assert.ok(!(await page("expenses")).includes(entry.title))
await api("restore",{kind:"expense",id:bill.id})
assert.equal((await fetch(base+receipt+"?file="+second.id)).status,200)
assert.equal((await fetch(url)).status,404)
await api("restore",{kind:"receipt",id:new URL(url).searchParams.get("file")})
assert.equal((await fetch(url)).status,200)
for (let i = 0; i < 16; i++)
  await api(
    "expenses",
    { title: "Page sample " + String(i).padStart(2, "0"), amount: 10 },
    201,
  );
const last = await page("expenses?q=sample&sort=title&page=2");
assert.ok(last.includes("Page sample 15") && !last.includes("Page sample 14"));
console.log(
  "PASS: vendor and stage totals, reminders, receipt upload/download/removal, payment details, search, filters and pagination",
);
