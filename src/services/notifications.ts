import { prisma } from "@/lib/prisma";
import { currentProject } from "./finance/service";
import { plusDays } from "./automation/recurring";
import { iso, today } from "./site/common";
import { formatCurrency as money } from "@/lib/formatters";
import type { Notice } from "@/lib/preferences";

type Alert = Omit<Notice, "read"> & { admin?: boolean };
export async function events(date = today()) {
  const project = await currentProject();
  if (!project) return [];
  const projectId = project.id,
    start = new Date(date),
    end = plusDays(start, 7);
  const [expenses, emis, budget, stages, files, failures] = await Promise.all([
    prisma.expense.findMany({
      where: {
        projectId,
        deletedAt: null,
        dueAmount: { gt: 0 },
        dueDate: { lte: end },
      },
      orderBy: { dueDate: "asc" },
      select: { id: true, title: true, dueAmount: true, dueDate: true },
    }),
    prisma.occurrence.findMany({
      where: {
        paymentId: null,
        skipped: false,
        due: { lte: end },
        rule: { projectId, loanId: { not: null } },
      },
      include: { rule: true },
      orderBy: { due: "asc" },
    }),
    prisma.expense.aggregate({
      where: { projectId, deletedAt: null },
      _sum: { amount: true },
    }),
    prisma.constructionStage.findMany({
      where: {
        projectId,
        status: { not: "COMPLETED" },
        endDate: { lt: start },
      },
      orderBy: { endDate: "asc" },
    }),
    prisma.reportFile.findMany({
      where: { projectId },
      select: { id: true, periodEnd: true, format: true },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
    prisma.delivery.findMany({
      where: { projectId, status: "FAILED" },
      select: { id: true, channel: true, job: true },
      orderBy: { updatedAt: "desc" },
      take: 3,
    }),
  ]);
  const rows: Alert[] = [];
  const spent = budget._sum.amount;
  if (
    project.budget &&
    spent &&
    spent.gt(0) &&
    spent.gte(project.budget.mul(0.9))
  ) {
    const exceeded = spent.gte(project.budget);
    rows.push({
      key: "budget-" + projectId + "-" + project.budget + "-" + exceeded,
      label: exceeded ? "Budget reached" : "90% of budget used",
      detail: project.name + " · " + money(spent),
      href: "/planning",
    });
  }
  for (const e of expenses) {
    const late = e.dueDate! < start;
    rows.push({
      key: ["expense", e.id, iso(e.dueDate!), e.dueAmount, late].join("/"),
      label: late ? "Overdue bill" : "Upcoming bill",
      detail: [e.title, iso(e.dueDate!), money(e.dueAmount!)].join(" · "),
      href: "/expenses?q=" + encodeURIComponent(e.title.slice(0, 150)),
    });
  }
  for (const e of emis)
    rows.push({
      key: "emi-" + e.id + "-" + (e.due < start),
      label: e.due < start ? "Overdue EMI" : "EMI due",
      detail: [e.rule.title, iso(e.due), money(e.rule.amount)].join(" · "),
      href: "/loans#loan-" + e.rule.loanId,
    });
  for (const s of stages)
    rows.push({
      key: "stage-" + s.id + "-" + iso(s.endDate!),
      label: "Stage overdue",
      detail: s.name + " · " + iso(s.endDate!),
      href: "/construction#stage-" + s.id,
    });
  for (const row of failures)
    rows.push({
      key: "failed-" + row.id,
      label: "Delivery failed",
      detail: row.channel,
      href:
        "/automation?view=" +
        (row.job.startsWith("Report ") ? "reports" : "reminders"),
      admin: true,
    });
  for (const file of files)
    rows.push({
      key: "report-" + file.id,
      label: "Report ready",
      detail: iso(file.periodEnd) + " · " + file.format.toUpperCase(),
      href: "/automation?view=reports",
      admin: true,
    });
  return rows;
}

export async function feed(
  user: { id: string; role: string },
  items?: Alert[],
): Promise<Notice[]> {
  const visible = (items ?? (await events())).filter(
    (row) => !row.admin || user.role === "ADMIN",
  );
  const reads = await prisma.noticeRead.findMany({
    where: { userId: user.id, event: { in: visible.map((row) => row.key) } },
    select: { event: true },
  });
  const seen = new Set(reads.map((row) => row.event));
  return visible.map(({ key, label, detail, href }) => ({
    key,
    label,
    detail,
    href,
    read: seen.has(key),
  }));
}
