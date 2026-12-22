import { FundingSourceType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { lockSource } from "@/services/finance/loans";
import { InvalidEntry } from "@/services/finance/money";
import { currentProject } from "@/services/finance/service";

type SourceInput = { name: string; type: FundingSourceType };
const include = { project: true, payments:{where:{deletedAt:null,expense:{deletedAt:null},}}, loan: true };

export function getFundingSources() {
  return prisma.fundingSource.findMany({
    orderBy: { createdAt: "desc" },
    include,
  });
}

async function identity(tx: Prisma.TransactionClient, input: SourceInput) {
  if (input.type !== "CONTRIBUTOR") return null;
  const matches = await tx.person.findMany({
    where: { name: { equals: input.name.trim(), mode: "insensitive" } },
  });
  if (matches.length > 1)
    throw new InvalidEntry(
      "Several contributors share this name. Use a distinct name.",
    );
  return (
    matches[0] ??
    (await tx.person.create({ data: { name: input.name.trim() } }))
  ).id;
}

export async function createFundingSource(input: SourceInput) {
  const project = await currentProject();
  if (!project || !input.name.trim())
    throw new InvalidEntry("Check project and name.");
  return prisma.$transaction(async (tx) =>
    tx.fundingSource.create({
      data: {
        name: input.name.trim(),
        type: input.type,
        projectId: project.id,
        personId: await identity(tx, input),
      },
    }),
  );
}

export function updateFundingSource(id: string, input: SourceInput) {
  return prisma.$transaction(async (tx) => {
    const source = await lockSource(tx, id);
    if (!input.name?.trim() || !input.type)
      throw new InvalidEntry("Name and type are required.");
    const changed = source.type !== input.type;
    if (
      changed &&
      (source.loanId ||
        (await tx.expensePayment.count({ where: { fundingSourceId: id } })))
    ) {
      throw new InvalidEntry(
        "Linked sources and sources with payments cannot change type. Deactivate this source and create another.",
      );
    }
    return tx.fundingSource.update({
      where: { id },
      include,
      data: {
        name: input.name.trim(),
        type: input.type,
        personId: changed ? await identity(tx, input) : source.personId,
      },
    });
  });
}

export function toggleFundingSourceStatus(id: string, isActive: boolean) {
  return prisma.fundingSource.update({
    where: { id },
    data: { isActive },
    include,
  });
}
