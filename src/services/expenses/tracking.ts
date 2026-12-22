import { prisma } from "@/lib/prisma";
import { methods } from "@/lib/tracking";
import { InvalidEntry } from "@/services/finance/money";

export function paymentInfo(body: { method?: unknown; reference?: unknown }) {
  const method = body.method;
  const ref = body.reference;
  if (
    method != null &&
    method !== "" &&
    (typeof method !== "string" || !Object.hasOwn(methods, method))
  )
    throw new InvalidEntry("Invalid payment method.");
  if (ref != null && (typeof ref !== "string" || ref.trim().length > 120))
    throw new InvalidEntry("Reference must be 120 characters or fewer.");
  return {
    method:
      method === undefined
        ? undefined
        : ((method || null) as keyof typeof methods | null),
    reference:
      ref === undefined
        ? undefined
        : typeof ref === "string"
          ? ref.trim() || null
          : null,
  };
}

export type TrackingInput = {
  vendorId?: string | null;
  stageId?: string | null;
  dueDate?: string | null;
};

export async function assignments(input: TrackingInput, projectId: string) {
  const { vendorId, stageId, dueDate } = input;
  if (
    vendorId &&
    (typeof vendorId !== "string" ||
      !(await prisma.vendor.findFirst({ where: { id: vendorId, projectId } })))
  )
    throw new InvalidEntry("Select a vendor from this project.");
  if (
    stageId &&
    (typeof stageId !== "string" ||
      !(await prisma.constructionStage.findFirst({
        where: { id: stageId, projectId },
      })))
  )
    throw new InvalidEntry("Select a stage from this project.");
  const date = dueDate ? new Date(dueDate + "T00:00:00Z") : null;
  if (
    date &&
    (!Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== dueDate)
  )
    throw new InvalidEntry("Invalid payment due date.");
  return {
    vendorId: vendorId === "" ? null : vendorId,
    stageId: stageId === "" ? null : stageId,
    dueDate: dueDate === undefined ? undefined : date,
  };
}

export const expenseRelations = {
  project: true,
  vendor: true,
  stage: true,
  category: true,
  receipts: {where:{deletedAt:null},
    select: { id: true, name: true, size: true, mime: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  },
  contributions: { include: { person: true } },
  payments: {where:{deletedAt:null}, orderBy: { paidAt: "desc" }, include: { fundingSource: true } },
} as const;
