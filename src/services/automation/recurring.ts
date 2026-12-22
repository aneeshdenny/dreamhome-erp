import type { Prisma, RecurringRule } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { lockProject } from "@/services/project";
import { iso } from "@/services/site/common";
import { categoryFor } from "./categories";
import { InvalidEntry } from "../finance/money";

export const plusDays = (date: Date, n: number) =>
  new Date(date.getTime() + 86400000 * n);
export function advance(
  rule: Pick<RecurringRule, "weekly" | "starts">,
  due: Date,
) {
  if (rule.weekly) return plusDays(due, 7);
  const last = new Date(
    Date.UTC(due.getUTCFullYear(), due.getUTCMonth() + 2, 0),
  );
  last.setUTCDate(Math.min(rule.starts.getUTCDate(), last.getUTCDate()));
  return last;
}

// Called inside a transaction. A project row lock serializes scheduled and manual runs.
export async function generateDue(
  projectId: string,
  through: Date,
  tx: Prisma.TransactionClient = prisma,
) {
  await lockProject(projectId, tx);
  const rules = await tx.recurringRule.findMany({
    where: { projectId, active: true, nextDate: { lte: through } },
  });
  let count = 0;
  for (const rule of rules) {
    let due = rule.nextDate;
    for (
      let i = 0;
      i < 60 && due <= through && (!rule.ends || due <= rule.ends);
      i++
    ) {
      let expenseId: string | null = null;
      if (!rule.loanId) {
        const categoryId =
          rule.categoryId ?? (await categoryFor(projectId, rule.title, tx));
        const expense = await tx.expense.create({
          data: {
            projectId,
            title: rule.title,
            amount: rule.amount,
            dueAmount: rule.amount,
            categoryId,
            dueDate: due,
            createdAt: due,
            note: "Recurring bill · " + iso(due),
          },
          select: { id: true },
        });
        expenseId = expense.id;
      }
      await tx.occurrence.create({ data: { ruleId: rule.id, due, expenseId } });
      count++;
      due = advance(rule, due);
    }
    await tx.recurringRule.update({
      where: { id: rule.id },
      data: { nextDate: due, active: !rule.ends || due <= rule.ends },
    });
  }
  return count;
}

export async function attachEmi(
  tx: Prisma.TransactionClient,
  occurrenceId: string,
  loanId: string,
  paymentId: string,
) {
  const payment = await tx.loanPayment.findFirst({
    where: { id: paymentId, loanId, occurrence: null },
  });
  const open = await tx.occurrence.findFirst({
    where: {
      id: occurrenceId,
      rule: { loanId },
      paymentId: null,
      skipped: false,
    },
    include: { rule: true },
  });
  if (!open || !payment)
    throw new InvalidEntry(
      "Check the instalment and repayment. A repayment can only be linked once.",
    );
  if (!payment.amount.eq(open.rule.amount))
    throw new InvalidEntry("Choose a repayment equal to the scheduled EMI.");
  const updated = await tx.occurrence.updateMany({
    where: { id: open.id, paymentId: null, skipped: false },
    data: { paymentId },
  });
  if (!updated.count)
    throw new InvalidEntry("This instalment has already been processed.");
}
