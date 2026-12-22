import { prisma } from "@/lib/prisma";
import { day, getReport } from "../finance/report";
import { excelReport, pdfReport } from "../finance/export";
import { currentProject } from "../finance/service";
import { iso } from "../site/common";
import { generateDue, plusDays, advance } from "./recurring";
import { deliver } from "./delivery";
import { sum } from "../finance/money";
import { formatCurrency as money } from "@/lib/formatters";

export function lastPeriod(today: Date, frequency: string) {
  const weekly = frequency === "weekly";
  const first = weekly
    ? plusDays(today, -((today.getUTCDay() + 6) % 7))
    : new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const start = weekly
    ? plusDays(first, -7)
    : new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() - 1, 1));
  return { periodStart: start, periodEnd: plusDays(first, -1) };
}
export function filename(from: Date, to: Date, format: string) {
  return "dreamhome-" + iso(from) + "-" + iso(to) + "." + format;
}

export async function outstanding(
  projectId: string,
  today: Date,
  leadDays: number,
) {
  const stop = plusDays(today, leadDays);
  const [expenses, emis, upcoming] = await Promise.all([
    prisma.expense.findMany({
      where: {
        projectId,
        deletedAt: null,
        dueDate: { lte: stop },
        dueAmount: { gt: 0 },
      },
      select: { title: true, dueDate: true, dueAmount: true },
    }),
    prisma.occurrence.findMany({
      where: {
        rule: { projectId, loanId: { not: null } },
        skipped: false,
        paymentId: null,
        due: { lte: stop },
      },
      include: { rule: true },
    }),
    prisma.recurringRule.findMany({
      where: { projectId, active: true, nextDate: { gt: today, lte: stop } },
    }),
  ]);
  const rows = expenses.map((e) => ({
    title: e.title,
    due: iso(e.dueDate!),
    amount: e.dueAmount!,
  }));
  for (const e of emis)
    rows.push({ title: e.rule.title, due: iso(e.due), amount: e.rule.amount });
  for (const rule of upcoming) {
    for (
      let due = rule.nextDate;
      due <= stop && (!rule.ends || due <= rule.ends);
      due = advance(rule, due)
    )
      rows.push({ title: rule.title, due: iso(due), amount: rule.amount });
  }
  return rows.sort((a, b) => a.due.localeCompare(b.due));
}

export async function automate(now = new Date()) {
  const project = await currentProject();
  if (!project) return;
  const projectId = project.id;
  const date = day(now);
  const today = new Date(date);
  const { created, config } = await prisma.$transaction(
    async (tx) => {
      const count = await generateDue(projectId, today, tx);
      if (count)
        await tx.auditLog.create({
          data: {
            actor: "scheduler",
            action: "GENERATE",
            target: count + " recurring entries · " + date,
          },
        });
      const config = await tx.automationConfig.upsert({
        where: { projectId },
        create: { projectId },
        update: {},
      });
      return { created: count, config };
    },
    { timeout: 60000 },
  );
  if (config.reportFrequency) {
    const period = lastPeriod(today, config.reportFrequency),
      format = config.reportFormat;
    const key = { ...period, format, projectId };
    const where = { projectId_periodStart_periodEnd_format: key };
    let file = await prisma.reportFile.findUnique({
      where,
      select: { id: true },
    });
    if (!file) {
      const report = await getReport({
        from: iso(period.periodStart),
        to: iso(period.periodEnd),
      });
      const content = new Uint8Array(
        format === "pdf" ? await pdfReport(report) : await excelReport(report),
      );
      file = await prisma.$transaction(async (tx) => {
        const inserted = await tx.reportFile.createMany({
          data: [{ ...key, content }],
          skipDuplicates: true,
        });
        const row = await tx.reportFile.findUniqueOrThrow({
          where,
          select: { id: true },
        });
        if (inserted.count)
          await tx.auditLog.create({
            data: { actor: "scheduler", action: "REPORT", target: row.id },
          });
        return row;
      });
    }
    if (config.reportEmail) {
      await deliver(projectId, "Report " + file.id, "email", {
        to: config.reportEmail,
        subject: "DreamHome financial report · " + iso(period.periodEnd),
        text:
          "Financial report for all projects from " +
          iso(period.periodStart) +
          " through " +
          iso(period.periodEnd) +
          " (IST).",
        attachment: {
          filename: filename(period.periodStart, period.periodEnd, format),
          content: async () =>
            Buffer.from(
              (
                await prisma.reportFile.findUniqueOrThrow({
                  where,
                  select: { content: true },
                })
              ).content,
            ),
        },
      });
    }
  }
  if (
    (config.reminderEmail || config.whatsapp) &&
    now >= new Date(date + "T09:00:00+05:30")
  ) {
    const rows = await outstanding(projectId, today, config.leadDays);
    if (rows.length) {
      const due = iso(plusDays(today, config.leadDays)),
        total = money(sum(rows));
      const text = [
        "DreamHome · " +
          rows.length +
          " unpaid items through " +
          due +
          " · " +
          total,
        ...rows.map(
          (row) => row.due + " · " + row.title + " · " + money(row.amount),
        ),
      ].join("\n");
      const job = "Reminders " + date;
      const subject = "DreamHome payment reminders · " + date;
      if (config.reminderEmail)
        await deliver(projectId, job, "email", {
          to: config.reminderEmail,
          text,
          subject,
        });
      if (config.whatsapp)
        await deliver(projectId, job, "whatsapp", {
          to: config.whatsapp,
          text,
          subject,
          variables: [due, String(rows.length), total],
        });
    }
  }
  await prisma.automationConfig.update({
    where: { projectId },
    data: { checkedAt: now },
  });
  return { created };
}
