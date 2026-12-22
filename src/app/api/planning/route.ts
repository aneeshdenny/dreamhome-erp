import { lockProject } from "@/services/project";
import { protect } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { amount, failure, InvalidEntry, plain } from "@/services/finance/money";
import { loadPlanning } from "@/services/planning/load";
import { settlementSnapshot } from "@/services/planning/settlement";

export const GET = protect("VIEWER", async () =>
  Response.json({ data: plain(await loadPlanning()) }),
);

function integer(value: unknown, min: number, max: number) {
  if (
    !/^\d{1,5}$/.test(String(value)) ||
    Number(value) < min ||
    Number(value) > max
  )
    throw new InvalidEntry(
      "Enter a whole number from " + min + " to " + max + ".",
    );
  return Number(value);
}
function percentage(value: unknown) {
  const result = amount(value, true);
  if (result.gt(100)) throw new InvalidEntry("Percentages cannot exceed 100.");
  return result;
}
export const POST = protect("ADMIN", async (request: Request) => {
  try {
    const body = await request.json().catch(() => null);
    const projectId = await lockProject(body?.projectId);
    if (body.kind === "plan") {
      const progress = body.progress === "" ? null : percentage(body.progress);
      const remaining =
        body.remaining === "" ? null : amount(body.remaining, true);
      if (progress?.isZero() || (progress !== null && remaining !== null))
        throw new InvalidEntry(
          "Enter either a completion percentage above zero or the remaining cost. Clear both for automatic estimates.",
        );
      const data = {
        progress,
        remaining,
        months: integer(body.months, 1, 36),
        contingency: percentage(body.contingency),
        openingCash: amount(body.openingCash, true),
        monthlyInflow: amount(body.monthlyInflow, true),
        includeLoanFunds: body.includeLoanFunds === "on",
      };
      await prisma.projectPlan.upsert({
        where: { projectId },
        create: { projectId, ...data },
        update: data,
      });
    } else if (body.kind === "budgets") {
      const categories = await prisma.expenseCategory.findMany({
        select: { id: true },
      });
      const allocations = categories.flatMap(({ id }) => {
        const value = body["category-" + id];
        return value === ""
          ? []
          : [{ categoryId: id, projectId, budget: amount(value, true) }];
      });
      await prisma.categoryBudget.deleteMany({ where: { projectId } });
      if (allocations.length)
        await prisma.categoryBudget.createMany({ data: allocations });
    } else if (body.kind === "shares") {
      const { people } = await settlementSnapshot(prisma, projectId);
      const shares = people.map((p) => ({
        projectId,
        personId: p.id,
        weight: integer(body["share-" + p.id], 0, 10000),
      }));
      if (!shares.some((s) => s.weight))
        throw new InvalidEntry(
          "At least one contributor needs a positive weight.",
        );
      await prisma.contributionShare.deleteMany({ where: { projectId } });
      await prisma.contributionShare.createMany({ data: shares });
    } else throw new InvalidEntry("Choose a valid plan action.");
    return Response.json({ audit: body.kind + " " + projectId });
  } catch (e) {
    return failure(e);
  }
});
