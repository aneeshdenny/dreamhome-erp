import { fetch, origin } from "./session.mjs";
import assert from "node:assert/strict";
import pg from "pg";
import sharp from "sharp";
import PDFDocument from "pdfkit";

assert.equal(new URL(process.env.DATABASE_URL).host, "127.0.0.1:59191");
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const rows = async (sql, ...values) => (await db.query(sql, values)).rows;
const post = async (path, data, status = 200, method = "POST") => {
  const multipart = data instanceof FormData;
  const response = await fetch(origin + "/api/" + path, {
    method,
    headers: multipart ? {} : { "content-type": "application/json" },
    body: multipart ? data : JSON.stringify(data),
  });
  const body = await response.json();
  assert.equal(
    response.status,
    status,
    path + " " + JSON.stringify(body).slice(0, 170),
  );
  return body;
};
const call = (kind, data = {}, status = 200) =>
  post("automation", { kind, projectId: "home", ...data }, status);
const bank = (kind, id, payment, status = 200) =>
  post("automation/bank", { kind, projectId: "home", id, payment }, status);
const form = (params) => {
  const f = new FormData();
  for (const [key, value] of Object.entries(params)) f.set(key, value);
  return f;
};
const page = async (view, expected) => {
  const res = await fetch(origin + "/automation?view=" + view, {
    redirect: "manual",
  });
  assert.equal(res.status, 200);
  const html = (await res.text()).split("<script>self.__next_f")[0];
  assert.ok(html.includes(expected), view + " missing " + expected);
};
try {
  const { data: material } = await post(
    "expense-categories",
    { name: "Materials" },
    201,
  );
  const { data: vendor } = await post(
    "expense-categories",
    { name: "Special orders" },
    201,
  );
  const add = async (options) =>
    (
      await post(
        "expenses",
        { title: "Cement bag", amount: 20, ...options },
        201,
      )
    ).data.categoryId;
  assert.equal(await add({}), material.id);
  await call("category", { keyword: "Stone", categoryId: material.id });
  await call("category", {
    keyword: "  STONE   depot ",
    categoryId: vendor.id,
  });
  assert.equal(await add({ title: "Stone Depot cement" }), vendor.id);
  assert.equal(
    await add({ title: "Stone Depot cement", categoryId: material.id }),
    material.id,
  );
  assert.equal(await add({ autoCategory: false }), null);
  await page("receipts", "stone depot");

  const image = await sharp({
    text: {
      text: '<span font="Arial 55">STONE DEPOT\nCement bags\nGrand Total  1250.50</span>',
    },
  })
    .flatten({ background: "white" })
    .png()
    .toBuffer();
  const receipt = new File([image], "receipt.png", { type: "image/png" });
  const draft = (await post("scan", form({ receipt }))).data;
  assert.match(draft.raw, /STONE DEPOT/i);
  assert.equal(draft.categoryId, vendor.id);
  assert.equal(draft.amount, "1250.50");
  const doc = new PDFDocument();
  const chunks = [];
  doc.on("data", (c) => chunks.push(c));
  doc
    .fontSize(16)
    .text("Stone Depot")
    .text("Date 29/02/2024")
    .text("Subtotal 30.25")
    .text("Grand Total INR 1,250.50");
  doc.addPage().text("Grand Total 4000");
  doc.end();
  await new Promise((resolve) => doc.once("end", resolve));
  const pdf = new File(chunks, "receipt.pdf", { type: "application/pdf" });
  const fields = (await post("scan", form({ receipt: pdf }))).data;
  assert.equal(fields.date, "2024-02-29");
  assert.equal(fields.amount, "1250.50");
  assert.equal(fields.title, "Stone Depot");
  await post(
    "scan",
    form({ receipt: new File(["bad"], "invalid.png", { type: "image/png" }) }),
    415,
  );
  assert.equal(
    (await rows('SELECT id FROM "Receipt" WHERE name=$1', "receipt.pdf"))
      .length,
    0,
  );
  const saved = await post(
    "scan",
    form({
      receipt: pdf,
      action: "save",
      title: "Reviewed bill",
      categoryId: vendor.id,
      amount: "1230.50",
      date: fields.date,
      dueDate: "2024-04-27",
    }),
    201,
  );
  const [bill] = await rows(
    'SELECT e."dueAmount",e."paidAmount",r.id,r.content FROM "Expense" e JOIN "Receipt" r ON e.id=r."expenseId" WHERE e.id=$1',
    saved.data.id,
  );
  assert.equal(bill.dueAmount, "1230.50");
  assert.equal(bill.paidAmount, "0.00");
  assert.ok(bill.content.equals(Buffer.concat(chunks)));
  assert.equal(
    (await post("scan", form({ id: bill.id }))).data.amount,
    "1250.50",
  );
  console.log(
    "PASS: category rules and overrides, local image OCR, PDF extraction, receipt review and original bytes",
  );

  await call("schedule", {
    title: "Cement delivery",
    amount: "80",
    frequency: "monthly",
    starts: "2024-01-31",
    ends: "2024-03-31",
  });
  await Promise.all([call("generate"), call("generate")]);
  const bills = await rows(
    'SELECT "dueDate"::text AS "day","dueAmount", "categoryId" FROM "Expense" WHERE title=$1 ORDER BY 1',
    "Cement delivery",
  );
  assert.deepEqual(
    bills.map((r) => r.day),
    ["2024-01-31", "2024-02-29", "2024-03-31"],
  );
  assert.ok(
    bills.every((b) => b.dueAmount === "80.00" && b.categoryId === material.id),
  );
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
  const loanCount = async () =>
    Number((await rows('SELECT count(*) FROM "LoanPayment"'))[0].count);
  const baseline = await loanCount();
  const emi = {
    loanId: "loan",
    amount: "125",
    frequency: "monthly",
    starts: today,
  };
  await call("schedule", emi);
  await call("schedule", emi, 409);
  assert.equal(await loanCount(), baseline);
  const [due] = await rows(
    'SELECT o.id,o."ruleId" FROM "Occurrence" o JOIN "RecurringRule" r ON o."ruleId"=r.id WHERE r."loanId"=$1',
    "loan",
  );
  await call("pause", { id: due.ruleId });
  await call("resume", { id: due.ruleId });
  await call("skip", { id: due.id });
  await call("link", { id: due.id, paymentId: "old" }, 400);
  await call("reopen", { id: due.id });
  await call("link", { id: due.id, paymentId: "old" });
  await call("link", { id: due.id, paymentId: "old" }, 400);
  await call("unlink", { id: due.id });
  await page("recurring", "Cement delivery");
  await page("recurring&state=due", "Mortgage");
  assert.equal(await loanCount(), baseline);
  const payment = {
    kind: "payment",
    loanId: "loan",
    personId: "alex",
    interest: "25",
    amount: "125",
    date: today,
    occurrenceId: due.id,
  };
  await post("loans", { ...payment, amount: "124" }, 400);
  assert.equal(await loanCount(), baseline);
  const repayment = await post("loans", payment, 201);
  assert.equal(
    (await rows('SELECT "paymentId" FROM "Occurrence" WHERE id=$1', due.id))[0]
      .paymentId,
    repayment.data.id,
  );
  await post("loans", payment, 400);
  assert.equal(await loanCount(), baseline + 1);
  await call("unlink", { id: due.id });
  console.log(
    "PASS: leap-year bills, repeat runs, EMI schedule, pause, skip, linking, repayment rollback and duplicate suppression",
  );

  const csv =
    "Date,Description,Reference,Amount\n02/12/2026,Foundation,A,-100.10\n2026-11-30,Loan,B,-125\n2026-11-30,Deposit,C,100\n02/12/2026,Foundation,A,-100.10\n";
  const upload = (text, action = "preview", status = 200) =>
    post(
      "automation/bank",
      form({
        action,
        account: "Site",
        projectId: "home",
        statement: new File([text], "test.csv", { type: "text/csv" }),
      }),
      status,
    );
  const preview = (await upload(csv)).data;
  assert.equal(preview.newCount, 3);
  assert.equal(preview.skipped, 1);
  assert.equal(preview.total, "325.20");
  assert.equal(
    (await upload('date,description,debit\n2024-01-01,Cement,"1,234.56"')).data
      .total,
    "1234.56",
  );
  await upload(csv + "2026-02-30,Bad,Z,-10\n", "import", 400);
  assert.equal((await rows('SELECT * FROM "BankLine"')).length, 0);
  await upload(csv, "import");
  await upload(csv, "import");
  assert.equal((await upload(csv)).data.duplicates, 3);
  const lines = await rows('SELECT id FROM "BankLine" ORDER BY reference,id');
  assert.equal(lines.length, 3);
  const [{ id: a }, { id: b }, { id: c }] = lines;
  await bank("match", a, "loan:old", 400);
  await bank("match", a, "expense:direct");
  await bank("match", b, "expense:direct", 400);
  await post("expense-payments/direct", {}, 400, "DELETE");
  await post("expenses/one", {}, 400, "DELETE");
  await bank("ignore", b);
  await page("bank&state=ignored", "Foundation");
  await bank("restore", b);
  await bank("match", c, "loan:old");
  await page("bank&state=matched", "Mortgage");
  await bank("unmatch", a);
  await page("bank", "Foundation");
  assert.equal(
    (await rows('SELECT * FROM "BankLine" WHERE "loanPaymentId"=$1', "old"))
      .length,
    1,
  );
  console.log(
    "PASS: duplicate-safe CSV imports, credit exclusion, atomic validation, expense and EMI reconciliation, matched payment protection",
  );

  await call(
    "reminders",
    { leadDays: 5, reminderEmail: "test@example.test" },
    400,
  );
  await call("reminders", { leadDays: 5, whatsapp: "555", confirm: "on" }, 400);
  await call("reminders", { leadDays: 31 }, 400);
  await call(
    "reports",
    { frequency: "weekly", format: "pdf", reportEmail: "test@example.test" },
    400,
  );
  await call("reminders", {
    leadDays: 5,
    reminderEmail: "digest@example.test",
    whatsapp: "+12025550111",
    confirm: "on",
  });
  await call("reports", {
    frequency: "monthly",
    format: "pdf",
    reportEmail: "report@example.test",
    confirm: "on",
  });
  await page("reminders", "Reviewed bill");
  await page("reports", "Report archive");
} finally {
  await db.end();
}
