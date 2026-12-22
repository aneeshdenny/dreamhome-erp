import { prisma } from "@/lib/prisma";
import { InvalidEntry } from "../finance/money";
import { checkInventory, checkPayroll } from "./balances";
import { today, iso, text, saved, type Fields } from "./common";

export async function manageSiteRecord(projectId: string, body: Fields) {
  const id = text(body.id);
  const kind = body.kind;
  if (kind === "award" || kind === "reopen") {
    const quote = await prisma.quotation.findFirstOrThrow({
      where: { id, projectId, archivedAt: null },
    });
    if (kind === "award") {
      if (quote.validUntil && iso(quote.validUntil) < today())
        throw new InvalidEntry("This quote has expired.");
      if (
        await prisma.quotation.count({
          where: {
            stageId: quote.stageId,
            scopeKey: quote.scopeKey,
            awardedAt: { not: null },
          },
        })
      )
        throw new InvalidEntry(
          "Reopen the existing award for this scope first.",
        );
    } else if (!quote.awardedAt)
      throw new InvalidEntry("This quote has no award.");
    return saved(
      kind,
      await prisma.quotation.update({
        where: { id },
        data: { awardedAt: kind === "award" ? new Date() : null },
      }),
    );
  }
  if (kind !== "archive" && kind !== "restore")
    throw new InvalidEntry("Choose a valid action.");
  const data = { archivedAt: kind === "archive" ? new Date() : null };
  const where = { id, archivedAt: kind === "archive" ? null : { not: null } };
  const action = kind + " " + text(body.resource, 20);
  switch (body.resource) {
    case "log":
      return saved(
        action,
        await prisma.siteLog.update({ where: { ...where, projectId }, data }),
      );
    case "photo":
      return saved(
        action,
        await prisma.sitePhoto.update({
          where: { ...where, projectId },
          data,
          select: { id: true },
        }),
      );
    case "quote":
      return saved(
        action,
        await prisma.quotation.update({
          where: { ...where, projectId, awardedAt: null },
          data,
        }),
      );
    case "move": {
      const row = await prisma.stockMove.update({
        where: { ...where, material: { projectId } },
        data,
      });
      await checkInventory(row.materialId);
      return saved(action, row);
    }
    case "attendance": {
      const row = await prisma.attendance.update({
        where: { ...where, worker: { projectId } },
        data,
      });
      await checkPayroll(row.workerId);
      return saved(action, row);
    }
    case "wage": {
      const row = await prisma.wagePayment.update({
        where: { ...where, worker: { projectId } },
        data,
      });
      await checkPayroll(row.workerId);
      return saved(action, row);
    }
    default:
      throw new InvalidEntry("Unknown site record.");
  }
}
