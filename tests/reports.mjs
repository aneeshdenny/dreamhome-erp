import {fetch} from "./session.mjs"
import assert from "node:assert/strict";
import ExcelJS from "exceljs";

const base = "http://127.0.0.1:3192/";
const range = "from=2026-12-01&to=2026-12-01";
const page = await (await fetch(base + "reports?" + range)).text();
assert.ok(page.includes("Foundation") && !page.includes("Roof"));
assert.ok(page.includes("100.25") && page.includes("1,849.7"));
for (const query of [
  "from=2026-02-30",
  "from=2026-12-02&to=2026-12-01",
  "from=2026-01-01&from=2026-02-01",
  "format=csv",
]) {
  const response = await fetch(base + "api/reports?format=pdf&" + query);
  assert.equal(response.status, 400);
}
async function download(format, query) {
  const response = await fetch(
    base + "api/reports?format=" + format + "&" + query,
  );
  assert.equal(response.status, 200);
  assert.ok(response.headers.get("content-disposition").includes("." + format));
  return Buffer.from(await response.arrayBuffer());
}
const excel = new ExcelJS.Workbook();
await excel.xlsx.load(await download("xlsx", range));
const cell = (sheet, coord) => excel.getWorksheet(sheet).getCell(coord).value;
assert.equal(cell("Expense ledger", "B5"), "Foundation");
assert.equal(cell("Expense ledger", "B6"), null);
assert.equal(cell("Unpaid balances", "F5"), 1849.7);
assert.equal(cell("Contributors", "C5"), 100.25);
assert.equal(cell("Monthly expenses", "A5"), "2026-12");
assert.equal(cell("Overview", "B5"), 5000.25);
assert.equal(cell("Overview", "B6"), 4000);
assert.equal(cell("Overview", "B9"), 2000);
assert.equal(cell("Loan progress", "E5"), 810.65);
for (const query of [range, "to=1900-01-01", ""]) {
  const bytes = await download("pdf", query);
  assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
  assert.ok(bytes.subarray(-12).toString().includes("%%EOF"));
}
console.log(
  "PASS: inclusive IST dates, invalid ranges, Excel values and PDF downloads",
);
