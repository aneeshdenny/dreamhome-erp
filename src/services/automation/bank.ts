import { createHash } from "node:crypto";
import { parse } from "csv-parse/sync";
import type { BankLine } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { amount, InvalidEntry } from "../finance/money";
import { dateBounds, day } from "../finance/report";
import { dateOf, iso, text } from "../site/common";
import { plusDays } from "./recurring";

export function statementRows(
  source: string,
  projectId: string,
  account: string,
) {
  let rows: string[][];
  try {
    rows = parse(source, {
      bom: true,
      trim: true,
      skip_empty_lines: true,
      max_record_size: 8192,
      to: 1002,
    });
  } catch {
    throw new InvalidEntry("Check CSV quoting and the number of columns.");
  }
  const columns = rows.shift()?.map((s) => s.trim().toLowerCase()) ?? [];
  const debit = columns.includes("debit");
  if (
    !columns.includes("date") ||
    !columns.includes("description") ||
    debit === columns.includes("amount") ||
    new Set(columns).size !== columns.length
  )
    throw new InvalidEntry(
      "Use date, description and either debit or signed amount. Reference is optional.",
    );
  if (
    !rows.length ||
    rows.length > 1000 ||
    source.includes("\u0000") ||
    source.includes("\uFFFD")
  )
    throw new InvalidEntry("Use a UTF-8 CSV with 1 to 1,000 transactions.");
  const counts = new Map<string, number>();
  const lines = rows.flatMap((row, index) => {
    const get = (name: string) => row[columns.indexOf(name)]?.trim();
    try {
      const raw = get(debit ? "debit" : "amount");
      if (debit && !raw && columns.includes("credit") && get("credit"))
        return [];
      if (
        !raw ||
        !/^[-+]?(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?$/.test(
          raw,
        ) ||
        (debit && raw.startsWith("-"))
      )
        throw new InvalidEntry("Invalid amount.");
      const cost = amount(raw.replace(/^[-+]/, "").replaceAll(",", ""), true);
      if (cost.isZero() || (!debit && !raw.startsWith("-"))) return [];
      const date = dateOf(
        get("date")?.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, "$3-$2-$1"),
      );
      const description = text(get("description"), 500);
      const reference = text(get("reference"), 120, false) || null;
      const key = JSON.stringify([
        iso(date),
        description,
        reference,
        cost.toFixed(2),
      ]);
      // Preserve two identical debits in one statement while deduplicating reimports.
      const sequence = (counts.get(key) ?? 0) + 1;
      counts.set(key, sequence);
      const fingerprint = createHash("sha256")
        .update(key + "#" + sequence)
        .digest("hex");
      return [
        {
          account,
          projectId,
          date,
          description,
          reference,
          amount: cost,
          fingerprint,
        },
      ];
    } catch {
      throw new InvalidEntry(
        "Check the date, description and amount in CSV record " +
          (index + 2) +
          ".",
      );
    }
  });
  if (!lines.length)
    throw new InvalidEntry(
      "No debits found. Use positive debits or negative signed amounts.",
    );
  return { lines, skipped: rows.length - lines.length };
}

export async function candidates(projectId: string, lines: BankLine[]) {
  const open = lines.filter(
    (l) => !l.ignored && !l.expensePaymentId && !l.loanPaymentId,
  );
  if (!open.length) return [];
  const dates = open.map((l) => l.date.getTime());
  const { start, end } = dateBounds({
    from: iso(plusDays(new Date(Math.min(...dates)), -7)),
    to: iso(plusDays(new Date(Math.max(...dates)), 7)),
  });
  const where = {
    bankLine: null,
    paidAt: { gte: start, lt: end },
    amount: { in: open.map((l) => l.amount) },
  };
  const [expenses, loans] = await Promise.all([
    prisma.expensePayment.findMany({
      where: {
        ...where,
        deletedAt: null,
        expense: { projectId, deletedAt: null },
      },
      include: { expense: { select: { title: true } } },
    }),
    prisma.loanPayment.findMany({
      where: { ...where, loan: { projectId } },
      include: { loan: { select: { title: true } } },
    }),
  ]);
  return [
    ...expenses.map((p) => ({
      id: "expense:" + p.id,
      title: p.expense.title,
      reference: p.reference,
      date: day(p.paidAt),
      amount: p.amount,
    })),
    ...loans.map((p) => ({
      id: "loan:" + p.id,
      title: "Loan · " + p.loan.title,
      reference: p.reference,
      date: day(p.paidAt),
      amount: p.amount,
    })),
  ];
}

export function matches(
  line: BankLine,
  options: Awaited<ReturnType<typeof candidates>>,
) {
  const distance = (date: string) =>
    Math.abs(+new Date(date) - line.date.getTime()) / 86400000;
  const score = (p: (typeof options)[number]) =>
    distance(p.date) -
    (line.reference && p.reference === line.reference ? 10 : 0);
  return options
    .filter((p) => p.amount.eq(line.amount) && distance(p.date) <= 7)
    .sort((a, b) => score(a) - score(b))
    .map((p) => ({
      id: p.id,
      name: [p.date, p.title, p.reference, p.id.slice(-6)]
        .filter(Boolean)
        .join(" · "),
    }));
}

export async function reconcile(
  projectId: string,
  id: string,
  kind: unknown,
  payment: unknown,
) {
  const line = await prisma.bankLine.findFirstOrThrow({
    where: { id, projectId },
  });
  const matched = line.loanPaymentId || line.expensePaymentId;
  if (kind === "unmatch" && matched) {
    await prisma.bankLine.update({
      where: { id },
      data: { loanPaymentId: null, expensePaymentId: null },
    });
  } else if (!matched && (kind === "ignore" || kind === "restore")) {
    await prisma.bankLine.update({
      where: { id },
      data: { ignored: kind === "ignore" },
    });
  } else if (kind === "match" && !matched && !line.ignored) {
    const choice = text(payment);
    const [type, paymentId] = choice.split(":");
    if (type === "expense" && paymentId) {
      const row = await prisma.expensePayment.findFirstOrThrow({
        where: { id: paymentId, expense: { projectId } },
        select: { expenseId: true },
      });
      await prisma.$queryRaw`SELECT id FROM "Expense" WHERE id = ${row.expenseId} FOR UPDATE`;
    }
    if (
      !matches(line, await candidates(projectId, [line])).some(
        (p) => p.id === choice,
      )
    )
      throw new InvalidEntry(
        "Payment unavailable. Check amount, date and existing matches.",
      );
    await prisma.bankLine.update({
      where: { id },
      data:
        type === "loan"
          ? { loanPaymentId: paymentId }
          : { expensePaymentId: paymentId },
    });
  } else
    throw new InvalidEntry("Statement line changed. Refresh and try again.");
}
