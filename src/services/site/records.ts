import { prisma } from "@/lib/prisma";
import { amount, InvalidEntry } from "../finance/money";
import { paymentInfo } from "../expenses/tracking";
import { checkInventory, checkPayroll } from "./balances";
import { dateOf, quantity, saved, stageFor, text, type Fields } from "./common";

export async function saveSiteRecord(
  projectId: string,
  body: Fields,
  author: string,
) {
  const id = body.id ? text(body.id) : null;
  switch (body.kind) {
    case "log": {
      const data = {
        activity: text(body.activity, 3000),
        weather: text(body.weather, 80, false) || null,
        blockers: text(body.blockers, 1000, false) || null,
        stageId: await stageFor(projectId, body.stageId),
        date: dateOf(body.date),
      };
      const row = id
        ? await prisma.siteLog.update({
            where: { id, projectId, archivedAt: null },
            data,
          })
        : await prisma.siteLog.create({ data: { projectId, author, ...data } });
      return saved("log", row);
    }
    case "material": {
      const data = {
        name: text(body.name),
        minimum: quantity(body.minimum || 0, true),
        unit: text(body.unit, 20),
      };
      if (id) {
        const material = await prisma.material.findFirstOrThrow({
          where: { id, projectId },
        });
        if (
          material.unit !== data.unit &&
          (await prisma.stockMove.count({ where: { materialId: id } }))
        )
          throw new InvalidEntry("Units cannot change after stock movements.");
        return saved(
          "material",
          await prisma.material.update({ where: { id, projectId }, data }),
        );
      }
      return saved(
        "material",
        await prisma.material.create({ data: { ...data, projectId } }),
      );
    }
    case "move": {
      const materialId = text(body.materialId);
      await prisma.material.findFirstOrThrow({
        where: { id: materialId, projectId },
      });
      const direction = body.direction;
      if (direction !== "RECEIVED" && direction !== "USED")
        throw new InvalidEntry("Choose a stock direction.");
      const row = await prisma.stockMove.create({
        data: {
          materialId,
          direction,
          quantity: quantity(body.quantity),
          date: dateOf(body.date),
          stageId: await stageFor(projectId, body.stageId),
          note: text(body.note, 200, false) || null,
        },
      });
      await checkInventory(materialId);
      return saved("stock " + direction, row);
    }
    case "quote": {
      const stageId = await stageFor(projectId, body.stageId);
      if (!stageId) throw new InvalidEntry("Choose the stage being quoted.");
      const vendorId = text(body.vendorId);
      await prisma.vendor.findFirstOrThrow({
        where: { id: vendorId, projectId, contractor: true },
      });
      const date = dateOf(body.date),
        validUntil = body.validUntil ? dateOf(body.validUntil, true) : null;
      if (validUntil && validUntil < date)
        throw new InvalidEntry("Validity must include the quote date.");
      const scope = text(body.scope, 180).replace(/\s+/g, " ");
      const data = {
        stageId,
        vendorId,
        scope,
        scopeKey: scope.toLowerCase(),
        amount: amount(body.amount),
        date,
        validUntil,
        terms: text(body.terms, 1000, false) || null,
      };
      const row = id
        ? await prisma.quotation.update({
            where: { id, projectId, awardedAt: null, archivedAt: null },
            data,
          })
        : await prisma.quotation.create({ data: { projectId, ...data } });
      return saved("quote", row);
    }
    case "worker": {
      const data = {
        name: text(body.name),
        trade: text(body.trade, 80),
        dailyRate: amount(body.dailyRate),
      };
      const row = id
        ? await prisma.worker.update({
            where: { id, projectId },
            data: { ...data, active: body.status !== "inactive" },
          })
        : await prisma.worker.create({ data: { projectId, ...data } });
      return saved("worker", row);
    }
    case "attendance": {
      const worker = await prisma.worker.findFirstOrThrow({
        where: { id: text(body.workerId), projectId, active: true },
      });
      const shift = body.shift;
      if (shift !== "FULL" && shift !== "HALF" && shift !== "ABSENT")
        throw new InvalidEntry("Choose a valid shift.");
      const extra = amount(body.extra || 0, true);
      if (shift === "ABSENT" && extra.gt(0))
        throw new InvalidEntry(
          "Absent workers cannot receive an overtime amount.",
        );
      const row = await prisma.attendance.create({
        data: {
          workerId: worker.id,
          dailyRate: worker.dailyRate,
          shift,
          extra,
          date: dateOf(body.date),
          stageId: await stageFor(projectId, body.stageId),
        },
      });
      return saved("attendance", row);
    }
    case "wage": {
      const workerId = text(body.workerId);
      await prisma.worker.findFirstOrThrow({
        where: { id: workerId, projectId },
      });
      const row = await prisma.wagePayment.create({
        data: {
          workerId,
          date: dateOf(body.date),
          amount: amount(body.amount),
          ...paymentInfo(body),
        },
      });
      await checkPayroll(workerId);
      return saved("wage", row);
    }
    default:
      throw new InvalidEntry("Unknown site entry.");
  }
}
