import { protect, error } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { currentProject } from "@/services/finance/service";
import type { Result } from "@/lib/preferences";

export const GET = protect("VIEWER", async (request: Request) => {
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return Response.json({ data: [] });
  if (q.length > 80 || q.includes("\u0000"))
    return error("Shorten the search.");
  const project = await currentProject();
  if (!project) return Response.json({ data: [] });
  const match = {
    contains: q.replace(/[\\_%]/g, "\\$&"),
    mode: "insensitive" as const,
  };
  const common = {
    select: { id: true, name: true },
    take: 5,
    orderBy: { name: "asc" as const },
  };
  const projectNames = {
    ...common,
    where: { projectId: project.id, name: match },
  };
  const [
    expenses,
    loans,
    people,
    vendors,
    stages,
    materials,
    workers,
    sources,
    categories,
  ] = await Promise.all([
    prisma.expense.findMany({
      where: {
        projectId: project.id,
        deletedAt: null,
        OR: [{ title: match }, { note: match }],
      },
      take: 8,
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true },
    }),
    prisma.loan.findMany({
      where: { projectId: project.id, title: match },
      select: { id: true, title: true },
      take: 5,
    }),
    prisma.person.findMany({ ...common, where: { name: match } }),
    prisma.vendor.findMany(projectNames),
    prisma.constructionStage.findMany(projectNames),
    prisma.material.findMany(projectNames),
    prisma.worker.findMany(projectNames),
    prisma.fundingSource.findMany(projectNames),
    prisma.expenseCategory.findMany({ ...common, where: { name: match } }),
  ]);
  const link = (
    items: { name: string; id: string }[],
    kind: string,
    path: string,
  ) =>
    items.map(({ id, name }) => ({
      kind,
      name,
      href: path + encodeURIComponent(id),
    }));
  const results: Result[] = [
    ...expenses.map((e) => ({
      name: e.title,
      kind: "Expenses",
      href: "/expenses?q=" + encodeURIComponent(e.title.slice(0, 150)),
    })),
    ...loans.map((l) => ({
      name: l.title,
      kind: "Loans",
      href: "/loans#loan-" + encodeURIComponent(l.id),
    })),
    ...link(people, "Contributions", "/contributions#row-"),
    ...link(categories, "Category", "/expenses?category="),
    ...link(vendors, "Vendors", "/construction?view=directory#vendor-"),
    ...link(stages, "Stages", "/construction?view=timeline#stage-"),
    ...link(materials, "Materials", "/construction?view=materials#row-"),
    ...link(workers, "Labour", "/construction?view=labour#row-"),
    ...link(sources, "Funding sources", "/funding-sources#source-"),
  ];
  return Response.json({ data: results });
});
