import { prisma } from "@/lib/prisma";
import { currentProject } from "@/services/finance/service";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const budget = body?.budget === "" ? null : Number(body?.budget);
  if (!name || (budget !== null && (!Number.isFinite(budget) || budget < 0))) {
    return Response.json({ message: "Enter a project name and a valid budget." }, { status: 400 });
  }
  const project = await currentProject();
  if ((body.id || null) !== (project?.id ?? null)) {
    return Response.json({ message: "Project changed. Refresh and try again." }, { status: 409 });
  }
  const data = { name, budget, description: String(body.description ?? "").trim() || null };
  if (project) await prisma.project.update({ where: { id: project.id }, data });
  else await prisma.project.create({ data });
  return Response.json({ success: true });
}
