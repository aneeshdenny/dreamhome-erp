import { lastPeriod } from "@/services/automation/worker";
import { protect, error } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { lockProject } from "@/services/project";
import { normalize } from "@/lib/categorize";
import { text, today, dateOf, siteFailure } from "@/services/site/common";
import { InvalidEntry, amount } from "@/services/finance/money";
import {
  advance,
  generateDue,
  attachEmi,
} from "@/services/automation/recurring";

function email(value: unknown) {
  const address = text(value, 254, false);
  if (
    address &&
    !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(address)
  )
    throw new InvalidEntry("Enter a single email address.");
  return address || null;
}

export const POST = protect("ADMIN", async (request: Request) => {
  try {
    const body = await request.json().catch(() => null);
    const projectId = await lockProject(body?.projectId);
    const now = new Date(today());
    const id = typeof body.id === "string" ? body.id : "";
    let target = id || projectId;
    const kind = body.kind;
    if (kind === "category") {
      const categoryId = text(body.categoryId);
      await prisma.expenseCategory.findUniqueOrThrow({
        where: { id: categoryId },
      });
      const keyword = normalize(text(body.keyword, 80));
      if (!keyword) throw new InvalidEntry("Enter a keyword.");
      const row = await prisma.categoryRule.upsert({
        where: { projectId_keyword: { projectId, keyword } },
        create: { keyword, categoryId, projectId },
        update: { categoryId },
      });
      target = row.id;
    } else if (kind === "removeRule") {
      await prisma.categoryRule.delete({ where: { id, projectId } });
    } else if (kind === "schedule") {
      const starts = dateOf(body.starts, true),
        ends = body.ends ? dateOf(body.ends, true) : null;
      if (ends && ends < starts)
        throw new InvalidEntry("End date must follow the first due date.");
      const loanId = body.loanId ? text(body.loanId) : null;
      const loan = loanId
        ? await prisma.loan.findFirstOrThrow({
            where: { id: loanId, projectId },
          })
        : null;
      if (
        !["weekly", "monthly"].includes(body.frequency) ||
        (loan && body.frequency !== "monthly")
      )
        throw new InvalidEntry("Select a valid interval. EMIs are monthly.");
      if (
        loan &&
        (await prisma.recurringRule.count({ where: { loanId, active: true } }))
      )
        return error("Pause the active schedule for this loan first.", 409);
      const title = loan ? "EMI · " + loan.title : text(body.title);
      const categoryId =
        !loan && body.categoryId ? text(body.categoryId) : null;
      if (categoryId)
        await prisma.expenseCategory.findUniqueOrThrow({
          where: { id: categoryId },
        });
      const cost = amount(body.amount || loan?.emiAmount);
      const rule = await prisma.recurringRule.create({
        data: {
          projectId,
          title,
          amount: cost,
          categoryId,
          loanId,
          weekly: body.frequency === "weekly",
          starts,
          ends,
          nextDate: starts,
        },
      });
      target = rule.id;
      await generateDue(projectId, now);
    } else if (kind === "pause" || kind === "resume") {
      const row = await prisma.recurringRule.findFirstOrThrow({
        where: { id, projectId },
      });
      let nextDate = row.nextDate;
      if (kind === "resume") {
        while (nextDate < now) nextDate = advance(row, nextDate);
        if (row.ends && nextDate > row.ends)
          throw new InvalidEntry("This schedule has ended.");
        if (
          row.loanId &&
          (await prisma.recurringRule.count({
            where: { loanId: row.loanId, active: true },
          }))
        )
          return error("Another EMI schedule is active.", 409);
      }
      await prisma.recurringRule.update({
        where: { id },
        data: { active: kind === "resume", nextDate },
      });
    } else if (kind === "generate") {
      const count = await generateDue(projectId, now);
      return Response.json({
        message: count + " new entries.",
        audit: "generate " + count,
      });
    } else if (["link", "unlink", "skip", "reopen"].includes(kind)) {
      const row = await prisma.occurrence.findFirstOrThrow({
        where: { id, rule: { projectId, loanId: { not: null } } },
        include: { rule: true },
      });
      if (kind === "link")
        await attachEmi(prisma, id, row.rule.loanId!, text(body.paymentId));
      else if (kind === "unlink")
        await prisma.occurrence.update({
          where: { id, AND: [{ paymentId: { not: null } }] },
          data: { paymentId: null },
        });
      else
        await prisma.occurrence.update({
          where: { id, AND: [{ paymentId: null }] },
          data: { skipped: kind === "skip" },
        });
    } else if (kind === "reminders" || kind === "reports") {
      const reminderEmail = email(body.reminderEmail);
      const reportEmail = body.frequency ? email(body.reportEmail) : null;
      const whatsapp = text(body.whatsapp, 20, false) || null;
      if ((reminderEmail || reportEmail || whatsapp) && body.confirm !== "on")
        throw new InvalidEntry("Confirm the recipient has opted in.");
      if (whatsapp && !/^\+[1-9]\d{7,14}$/.test(whatsapp))
        throw new InvalidEntry("Use an international number starting with +.");
      const leadDays = Number(body.leadDays);
      if (
        kind === "reminders" &&
        (!Number.isInteger(leadDays) || leadDays < 0 || leadDays > 30)
      )
        throw new InvalidEntry("Use a lead time of 0 to 30 days.");
      const reportFrequency = body.frequency || null,
        reportFormat = body.format;
      if (
        kind === "reports" &&
        (![null, "weekly", "monthly"].includes(reportFrequency) ||
          !["pdf", "xlsx"].includes(reportFormat))
      )
        throw new InvalidEntry("Choose the interval and file format.");
      const data =
        kind === "reminders"
          ? { reminderEmail, whatsapp, leadDays }
          : {
              reportFrequency,
              reportFormat,
              reportEmail: reportFrequency ? reportEmail : null,
            };
      await prisma.automationConfig.upsert({
        where: { projectId },
        create: { projectId, ...data },
        update: data,
      });
    } else if (kind === "retry") {
      const row = await prisma.delivery.findFirstOrThrow({
        where: { projectId, id },
      });
      const config = await prisma.automationConfig.findUniqueOrThrow({
        where: { projectId },
      });
      if (row.job.startsWith("Report ")) {
        if (!config.reportFrequency || !config.reportEmail)
          throw new InvalidEntry("Enable scheduled email reports first.");
        const file = await prisma.reportFile.findFirst({
          where: {
            projectId,
            ...lastPeriod(now, config.reportFrequency),
            format: config.reportFormat,
          },
          select: { id: true },
        });
        if (!file || row.job !== "Report " + file.id)
          throw new InvalidEntry("Only the latest period can be retried.");
      } else if (
        row.job !== "Reminders " + today() ||
        !(row.channel === "email" ? config.reminderEmail : config.whatsapp)
      )
        throw new InvalidEntry("Only today's active reminders can be retried.");
      if (
        row.status !== "FAILED" &&
        !(row.status === "SENDING" && +row.updatedAt < Date.now() - 3600000)
      )
        return error("Only failed or stalled deliveries can be retried.", 409);
      await prisma.delivery.update({
        where: { id, status: row.status },
        data: { status: "QUEUED", message: null },
      });
    } else throw new InvalidEntry("Unknown automation action.");
    return Response.json({ audit: kind + " " + target });
  } catch (e) {
    return siteFailure(e);
  }
});
