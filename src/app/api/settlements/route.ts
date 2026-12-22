import { currentUser, protect, error } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { amount, InvalidEntry, failure } from "@/services/finance/money";
import { day, periodOf } from "@/services/finance/report";
import { lockProject } from "@/services/planning/load";
import { settlementSnapshot } from "@/services/planning/settlement";

export const POST = protect("EDITOR", async (request: Request) => {
  try {
    const body = await request.json().catch(() => null);
    const projectId = await lockProject(body?.projectId);
    if (body.kind === "void") {
      if ((await currentUser())?.role !== "ADMIN")
        return error("Admin required", 403);
      if (typeof body.id !== "string")
        throw new InvalidEntry("Select a transfer.");
      const { count } = await prisma.settlement.updateMany({
        where: { id: body.id, projectId, voidedAt: null },
        data: { voidedAt: new Date() },
      });
      if (!count) return error("Transfer missing or already voided.", 409);
      return Response.json({ audit: "void " + body.id });
    }
    if (
      body.kind !== "transfer" ||
      !body.date ||
      !periodOf({ from: body.date }) ||
      body.date > day(new Date())
    )
      throw new InvalidEntry("Enter the date of a completed transfer.");
    const { pending, suggestions } = await settlementSnapshot(
      prisma,
      projectId,
    );
    if (pending)
      return error("Resolve possible duplicate contributions first.", 409);
    const row = suggestions.find(
      (s) => s.payerId === body.payerId && s.recipientId === body.recipientId,
    );
    if (!row || !row.amount.eq(amount(body.expected)))
      return error(
        "Suggested transfers changed. Refresh and check balances.",
        409,
      );
    const value = amount(body.amount);
    if (value.gt(row.amount))
      throw new InvalidEntry("Enter up to the suggested amount.");
    const record = await prisma.settlement.create({
      data: {
        projectId,
        payerId: row.payerId,
        recipientId: row.recipientId,
        amount: value,
        transferredAt: new Date(body.date),
      },
    });
    return Response.json({ audit: "transfer " + record.id }, { status: 201 });
  } catch (e) {
    return failure(e);
  }
});
