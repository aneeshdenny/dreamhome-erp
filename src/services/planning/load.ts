import { prisma } from "@/lib/prisma";
import { day } from "../finance/report";
import { InvalidEntry } from "../finance/money";
import { balances, loanList } from "../finance/loans";
import { budgetSnapshot } from "./budget";
import { cashFlow } from "./cash-flow";
import { settlementSnapshot } from "./settlement";

export async function loadPlanning() {
  return prisma.$transaction(
    async (tx) => {
      const project = await tx.project.findFirst({
        orderBy: { createdAt: "asc" },
      });
      if (!project) return null;
      const today = day(new Date());
      const { budget, bills } = await budgetSnapshot(tx, project, today);
      const loans = await loanList(project.id, tx);
      const settlement = await settlementSnapshot(tx, project.id);
      const flow = cashFlow(budget, bills, loans);
      const options = loans.map((l) => ({
        id: l.id,
        title: l.title,
        rate: l.interestRate?.toString() ?? "",
        principal: balances(l).outstanding?.toString() ?? null,
        limit: l.totalAmount.toString(),
      }));
      return { today, budget, flow, settlement, options };
    },
    { isolationLevel: "RepeatableRead" },
  );
}

// Serialize plan and transfer changes for the current project. Called only
// within the write transaction opened by protect().
export async function lockProject(id: unknown) {
  if (typeof id !== "string" || !id)
    throw new InvalidEntry("Select a project.");
  const [project] = await prisma.$queryRaw<
    { id: string }[]
  >`SELECT id FROM "Project" ORDER BY "createdAt" LIMIT 1 FOR UPDATE`;
  if (!project || project.id !== id)
    throw new InvalidEntry("Project changed. Refresh and try again.");
  return project.id;
}
