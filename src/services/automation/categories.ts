import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { suggestCategory } from "@/lib/categorize";
export async function categoryFor(
  projectId: string,
  text: string,
  tx: Prisma.TransactionClient = prisma,
) {
  const [categories, rules] = await Promise.all([
    tx.expenseCategory.findMany({ orderBy: { name: "asc" } }),
    tx.categoryRule.findMany({ where: { projectId } }),
  ]);
  return suggestCategory(text, categories, rules) || null;
}
