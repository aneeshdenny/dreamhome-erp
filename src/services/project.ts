import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { InvalidEntry } from "./finance/money";
// Serialize project operations within the transaction opened by protect().
export async function lockProject(
  id: unknown,
  tx: Prisma.TransactionClient = prisma,
) {
  if (typeof id !== "string" || !id)
    throw new InvalidEntry("Select a project.");
  const [project] = await tx.$queryRaw<
    { id: string }[]
  >`SELECT id FROM "Project" ORDER BY "createdAt" LIMIT 1 FOR UPDATE`;
  if (!project || project.id !== id)
    throw new InvalidEntry("Project changed. Refresh and try again.");
  return project.id;
}
