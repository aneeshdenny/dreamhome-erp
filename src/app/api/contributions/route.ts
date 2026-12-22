import {protect} from "@/lib/auth"
import { lockSource } from "@/services/finance/loans";
import { prisma } from "@/lib/prisma";
import { failure, InvalidEntry, sum } from "@/services/finance/money";

async function handlePOST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    await prisma.$transaction(async (tx) => {
      const id = String(body?.id ?? "");
      const original = await tx.contribution.findUniqueOrThrow({
        where: { id,expense:{deletedAt:null} },
      });
      const expenseId = original.expenseId;
      await tx.$queryRaw`SELECT id FROM "Expense" WHERE id = ${expenseId} FOR UPDATE`;
      const row = await tx.contribution.findUniqueOrThrow({
        where: { id,expense:{deletedAt:null} },
        include: {
          person: true,
          expense: {
            include: { payments: {where:{deletedAt:null}, include: { fundingSource: true } } },
          },
        },
      });
      if (row.reconciledPaymentId)
        throw new InvalidEntry("Already reconciled.");
      const { expense, personId } = row;
      let reconciledPaymentId: string;
      if (body.kind === "match") {
        const match = expense.payments.find(
          (p) =>
            p.predatesReconciliation &&
            p.id === body.paymentId &&
            p.amount.eq(row.amount) &&
            p.fundingSource.personId === personId,
        );
        if (
          !match ||
          (await tx.contribution.findUnique({
            where: { reconciledPaymentId: match.id },
          }))
        )
          throw new InvalidEntry("Matching payment no longer available.");
        reconciledPaymentId = match.id;
      } else if (body.kind === "import") {
        const projectId = expense.projectId;
        let source = await tx.fundingSource.findFirst({
          where: { projectId, personId },
        });
        if (source) {
          const locked = await lockSource(tx, source.id);
          if (locked.personId !== personId)
            throw new InvalidEntry(
              "Contributor changed. Refresh and try again.",
            );
        } else {
          const taken = await tx.fundingSource.findUnique({
            where: { projectId_name: { projectId, name: row.person.name } },
          });
          source = await tx.fundingSource.create({
            data: {
              projectId,
              personId,
              type: "CONTRIBUTOR",
              name: taken
                ? row.person.name + " (legacy " + personId + ")"
                : row.person.name,
            },
          });
        }
        const recorded = sum(expense.payments).plus(row.amount);
        const paidAmount = recorded.gt(expense.paidAmount)
          ? recorded
          : expense.paidAmount;
        if (paidAmount.gt(expense.amount))
          throw new InvalidEntry(
            "Import would exceed the expense total. Check for a duplicate.",
          );
        const imported = await tx.expensePayment.create({
          data: {
            expenseId,
            fundingSourceId: source.id,
            paidAt: row.paidAt,
            amount: row.amount,
            note: "Imported legacy contribution",
          },
        });
        reconciledPaymentId = imported.id;
        await tx.expense.update({
          where: { id: expenseId },
          data: { paidAmount, dueAmount: expense.amount.minus(paidAmount) },
        });
      } else throw new InvalidEntry("Select a reconciliation action.");
      await tx.contribution.update({
        where: { id,expense:{deletedAt:null} },
        data: { reconciledPaymentId },
      });
    });
    return Response.json({ success: true,audit:body.kind+" "+body.id });
  } catch (error) {
    return failure(error);
  }
}

export const POST=protect("EDITOR",handlePOST)
