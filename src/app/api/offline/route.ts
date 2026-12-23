import { currentUser, protect, error, digest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { currentProject } from "@/services/finance/service";
import { lockProject } from "@/services/project";
import { day } from "@/services/finance/report";
import { amount } from "@/services/finance/money";
import { text, siteFailure } from "@/services/site/common";
import { createExpense } from "@/services/expenses/service";

export const GET = protect("VIEWER", async () => {
  const user = (await currentUser())!;
  const project = await currentProject();
  if (!project) return error("Create a project first.");
  const projectId = project.id,
    where = { projectId, deletedAt: null };
  const [totals, expenses, stages, due] = await prisma.$transaction(
    [
      prisma.expense.aggregate({
        where,
        _sum: { amount: true, dueAmount: true },
      }),
      prisma.expense.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { title: true, amount: true, createdAt: true },
      }),
      prisma.constructionStage.findMany({
        where: { projectId },
        orderBy: { name: "asc" },
        select: { name: true, progress: true, status: true },
      }),
      prisma.expense.findMany({
        where: { ...where, dueDate: { not: null }, dueAmount: { gt: 0 } },
        take: 10,
        orderBy: { dueDate: "asc" },
        select: { title: true, dueDate: true, dueAmount: true },
      }),
    ],
    { isolationLevel: "RepeatableRead" },
  );
  return Response.json({
    owner: user.id,
    editor: user.role !== "VIEWER",
    language: user.language,
    theme: user.theme,
    updated: new Date(),
    projectId,
    name: project.name,
    budget: project.budget,
    spent: totals._sum.amount ?? 0,
    outstanding: totals._sum.dueAmount ?? 0,
    stages,
    due,
    expenses: expenses.map((e) => ({
      title: e.title,
      amount: e.amount,
      date: day(e.createdAt),
    })),
  });
});

// Both online quick entry and offline draft review use a client-generated ID.
// The project lock makes an ambiguous network retry safe even across workers.
export const POST = protect("EDITOR", async (request: Request) => {
  try {
    const user = (await currentUser())!;
    const data = await request.json().catch(() => null);
    if (!data || data.owner !== user.id)
      return error("Sign in with the original account.", 403);
    if (
      typeof data.id !== "string" ||
      !/^([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i.test(
        data.id,
      )
    )
      return error("Invalid draft.");
    const projectId = await lockProject(data.projectId);
    const quickKey = digest(user.id + "/" + data.id);
    const total = amount(data.amount);
    const title = text(data.title),
      note = text(data.note, 500, false);
    const existing = await prisma.expense.findUnique({ where: { quickKey } });
    if (existing) {
      if (
        existing.projectId !== projectId ||
        existing.deletedAt ||
        existing.title !== title ||
        !existing.amount.eq(total) ||
        (existing.note ?? "") !== note
      )
        return error("This draft has changed. Check Expenses.", 409);
      return Response.json({ data: { id: existing.id } });
    }
    const expense = await createExpense({
      quickKey,
      title,
      amount: total.toNumber(),
      note,
    });
    return Response.json({ data: { id: expense.id } }, { status: 201 });
  } catch (e) {
    return siteFailure(e);
  }
});
