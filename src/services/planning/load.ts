import { prisma } from "@/lib/prisma";
import { day } from "../finance/report";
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
