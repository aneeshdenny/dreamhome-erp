import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { suggestCategory } from "@/lib/categorize";
export async function categoryFor(
  projectId: string,
  text: string,
  tx: Prisma.TransactionClient = prisma,
) {
  const categories = await tx.expenseCategory.findMany({
    orderBy: { name: "asc" },
  });
  const rules = await tx.categoryRule.findMany({ where: { projectId } });
  return suggestCategory(text, categories, rules) || null;
}
