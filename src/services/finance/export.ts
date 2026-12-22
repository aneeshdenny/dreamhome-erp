import { Workbook } from "exceljs";
import pdf from "pdfmake";
import fonts from "pdfmake/fonts/Roboto";
import type { Content } from "pdfmake/interfaces";
import { day, percent, type Report } from "./report";
import { formatCurrency } from "@/lib/formatters";
import type { Money } from "./money";

// These exports only need the four bundled Roboto files.
const allowedFonts = new Set(Object.values(fonts.Roboto));
pdf.setUrlAccessPolicy(() => false);
pdf.setLocalAccessPolicy((path) => allowedFonts.has(path));
pdf.addFonts(fonts);

type Cell = string | Money | null;
type Section = { name: string; columns: string[]; rows: Cell[][] };

function sections(r: Report): Section[] {
  const usage = r.budget ? percent(r.spent, r.budget) : null;
  const expenses = r.items.map((e) => [
    e.date,
    e.name,
    e.category,
    e.amount,
    e.paid,
    e.due,
  ]);
  return [
    {
      name: "Overview",
      columns: ["Measure", "Value"],
      rows: [
        ["Budget · all dates", r.budget ?? "Unset"],
        ["Expenses · all dates", r.spent],
        ["Budget used", usage === null ? "No positive budget" : usage + "%"],
        ["Budget remaining", r.budget?.minus(r.spent) ?? "Unset"],
        ["Expenses recorded in period", r.total],
        ["Paid to date on those expenses", r.paid],
        ["Outstanding on those expenses", r.due],
        ["Contributions incl. EMIs", r.contributed],
        ["Sanctioned loans · all dates", r.sanctioned],
        ["Outstanding principal · current", r.outstanding],
        ["Possible duplicate contributions excluded", String(r.pending)],
      ],
    },
    {
      name: "Monthly expenses",
      columns: ["Month", "Expenses"],
      rows: r.monthly.map((m) => [m.name, m.amount]),
    },
    {
      name: "Categories",
      columns: ["Category", "Expenses", "Paid to date", "Outstanding"],
      rows: r.categories.map((g) => [
        g.name,
        g.amount,
        g.paid,
        g.amount.minus(g.paid),
      ]),
    },
    {
      name: "Contributors",
      columns: ["Contributor", "Direct", "EMIs", "Total", "Share"],
      rows: r.contributors.map((p) => [
        p.name,
        p.direct,
        p.emi,
        p.amount,
        (percent(p.amount, r.contributed) ?? 0) + "%",
      ]),
    },
    {
      name: "Loan progress",
      columns: [
        "Loan",
        "Sanctioned",
        "Disbursed",
        "Principal paid",
        "Outstanding",
        "Period EMIs",
      ],
      rows: r.progress.map((l) => [
        l.name,
        l.sanctioned,
        l.disbursed,
        l.principal,
        l.outstanding,
        l.paid,
      ]),
    },
    {
      name: "Funding sources",
      columns: ["Source", "Type", "Payments"],
      rows: r.sources.map((s) => [s.name, s.type, s.amount]),
    },
    {
      name: "Unpaid balances",
      columns: [
        "Recorded",
        "Expense",
        "Category",
        "Amount",
        "Paid to date",
        "Due",
      ],
      rows: expenses.filter((_, i) => r.items[i].due.gt(0)),
    },
    {
      name: "Expense ledger",
      columns: [
        "Recorded",
        "Expense",
        "Category",
        "Amount",
        "Paid to date",
        "Due",
      ],
      rows: expenses,
    },
    {
      name: "Contribution ledger",
      columns: ["Paid on", "Contributor", "Expense or loan", "Type", "Amount"],
      rows: r.contributions.map((c) => [
        day(c.date),
        c.person.name,
        c.description,
        c.kind,
        c.amount,
      ]),
    },
  ];
}
const note =
  "INR · IST · Expenses by date recorded, payments by date paid. Budget and loan balances are current.";
export async function excelReport(report: Report) {
  const book = new Workbook();
  book.creator = "DreamHome ERP";
  for (const { name, columns, rows } of sections(report)) {
    const sheet = book.addWorksheet(name, {
      views: [{ state: "frozen", ySplit: 4 }],
      pageSetup: {
        orientation: "landscape",
        fitToPage: true,
        fitToHeight: 0,
        fitToWidth: 1,
      },
    });
    sheet.columns = columns.map((c, i) => ({
      width:
        name === "Overview"
          ? i === 0
            ? 56
            : 31
          : [
                "Expense",
                "Expense or loan",
                "Contributor",
                "Category",
                "Source",
                "Loan",
              ].includes(c)
            ? 31
            : 20,
    }));
    for (const [i, title] of [
      "DreamHome ERP   /   " + name,
      report.label + "   ·   All projects",
      note,
    ].entries()) {
      sheet.mergeCells(i + 1, 1, i + 1, columns.length);
      const cell = sheet.getCell(i + 1, 1);
      cell.value = title;
      cell.font = {
        bold: i === 0,
        size: i === 0 ? 15 : 10,
        color: { argb: "FF134E4A" },
      };
      cell.alignment = { vertical: "middle", wrapText: true };
      sheet.getRow(i + 1).height = i === 2 ? 46 : 26;
    }
    const header = sheet.addRow(columns);
    header.height = 23;
    header.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF115E59" },
      };
    });
    for (const values of rows) {
      const row = sheet.addRow(
        values.map((v) =>
          v === null ? "Pending" : typeof v === "string" ? v : v.toNumber(),
        ),
      );
      row.eachCell((cell) => {
        if (typeof cell.value === "number")
          cell.numFmt = "#,##0.00;[Red](#,##0.00);0.00";
        else cell.alignment = { wrapText: true };
        if (row.number % 2 === 0)
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFF0FDFA" },
          };
      });
    }
    if (rows.length)
      sheet.autoFilter = {
        from: { row: 4, column: 1 },
        to: { row: 4 + rows.length, column: columns.length },
      };
    else sheet.addRow(["No records"]);
  }
  return book.xlsx.writeBuffer();
}

export async function pdfReport(report: Report) {
  const content: Content[] = [
    {
      text: "Construction finance",
      fontSize: 22,
      bold: true,
      color: "#134e4a",
    },
    { text: report.label + "   /   All projects", margin: [0, 4, 0, 6] },
    { text: note, color: "#475569", fontSize: 9 },
  ];
  for (const section of sections(report)) {
    const { name, columns, rows } = section;
    content.push({
      text: name,
      bold: true,
      fontSize: 13,
      color: "#115e59",
      margin: [0, 15, 0, 5],
      headlineLevel: 1,
    });
    if (!rows.length) {
      content.push({ text: "No records", color: "#64748b" });
      continue;
    }
    content.push({
      layout: "lightHorizontalLines",
      table: {
        headerRows: 1,
        keepWithHeaderRows: 1,
        widths: columns.map(() => "*"),
        body: [
          columns.map((text) => ({
            text,
            bold: true,
            color: "white",
            fillColor: "#115e59",
          })),
          ...rows.map((values) =>
            values.map((v) =>
              typeof v === "string"
                ? { text: v }
                : {
                    text: v === null ? "Pending" : formatCurrency(v),
                    alignment: "right" as const,
                  },
            ),
          ),
        ],
      },
    });
  }
  return pdf
    .createPdf({
      pageSize: "A4",
      pageOrientation: "landscape",
      pageMargins: [36, 42, 36, 36],
      info: { title: "DreamHome ERP · " + report.label },
      defaultStyle: { fontSize: 10 },
      content,
      header: {
        text: "DREAMHOME ERP     /     FINANCIAL REPORT",
        fontSize: 9,
        bold: true,
        color: "#0f766e",
        margin: [36, 18, 36, 0],
      },
      footer: (page, count) => ({
        text: report.label + "    ·    " + page + " / " + count,
        alignment: "right",
        margin: [36, 8, 36, 0],
        fontSize: 9,
      }),
      pageBreakBefore: (node, container) =>
        node.headlineLevel === 1 && !container.getFollowingNodesOnPage().length,
    })
    .getBuffer();
}
