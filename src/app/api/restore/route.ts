import { protect, error } from "@/lib/auth";
import { prisma as tx } from "@/lib/prisma";
import { lockSource, checkFunds } from "@/services/finance/loans";
import { D, InvalidEntry } from "@/services/finance/money";
export const POST = protect("ADMIN", async (request: Request) => {
  const data = await request.json().catch(() => null);
  const id = data?.id,
    kind = data?.kind;
  if (
    typeof id !== "string" ||
    !["expense", "payment", "receipt"].includes(kind)
  )
    return error("Invalid record");
  const where = { id, deletedAt: { not: null } };
  const expenseId =
    kind === "expense"
      ? id
      : kind === "payment"
        ? (await tx.expensePayment.findFirst({ where }))?.expenseId
        : (await tx.receipt.findFirst({ where, select: { expenseId: true } }))
            ?.expenseId;
  if (!expenseId) return error("Archive entry missing", 404);
  await tx.$queryRaw`SELECT id FROM "Expense" WHERE id = ${expenseId} FOR UPDATE`;
  const expense = await tx.expense.findUnique({ where: { id: expenseId } });
  if (!expense || !!expense.deletedAt !== (kind === "expense"))
    return error("Check the parent expense status", 409);
  try {
    if (kind === "receipt") {
      await tx.receipt.update({
        where,
        data: { deletedAt: null },
        select: { id: true },
      });
    } else {
      if (kind === "payment") {
        const payment = await tx.expensePayment.findFirst({ where });
        if (!payment) return error("Already restored", 409);
        const paidAmount = expense.paidAmount.plus(payment.amount);
        if (paidAmount.gt(expense.amount))
          return error("Payment exceeds remaining balance", 409);
        await tx.expensePayment.update({ where, data: { deletedAt: null } });
        await tx.expense.update({
          where: { id: expenseId },
          data: { paidAmount, dueAmount: expense.amount.minus(paidAmount) },
        });
      } else await tx.expense.update({ where, data: { deletedAt: null } });
      // Revalidate loan usage including the newly visible rows before committing.
      const rows = await tx.expensePayment.findMany({
        where: {
          expenseId,
          deletedAt: null,
          ...(kind === "payment" ? { id } : {}),
        },
        select: { fundingSourceId: true },
      });
      for (const sourceId of [
        ...new Set(rows.map((r) => r.fundingSourceId)),
      ].sort()) {
        const source = await lockSource(tx, sourceId);
        if (source.loanId)
          await checkFunds(tx, source.loanId, expense.projectId, new D(0));
      }
    }
    return Response.json({ audit: kind + " " + id });
  } catch (e) {
    if (e instanceof InvalidEntry) return error(e.message, 409);
    throw e;
  }
});
