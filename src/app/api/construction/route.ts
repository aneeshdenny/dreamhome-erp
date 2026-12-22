import {protect} from "@/lib/auth"
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { currentProject } from "@/services/finance/service";
import { amount, failure, InvalidEntry, plain } from "@/services/finance/money";
import { statuses } from "@/lib/tracking";

async function handlePOST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const project = await currentProject();
    if (!project) throw new InvalidEntry("Create a project in Settings first.");
    const projectId = project.id;
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    if (!name || name.length > 120)
      throw new InvalidEntry("Enter a name up to 120 characters.");
    const id = body.id ? String(body.id) : null;
    if (body.kind === "vendor") {
      const data = {
        name,
        contractor: body.role === "contractor",
        phone: String(body.phone ?? "").trim() || null,
        trade: String(body.trade ?? "").trim() || null,
      };
      if ((data.phone?.length ?? 0) > 40 || (data.trade?.length ?? 0) > 100)
        throw new InvalidEntry("Check contact details.");
      const vendor = id
        ? await prisma.vendor.update({ where: { id, projectId }, data })
        : await prisma.vendor.create({ data: { projectId, ...data } });
      return Response.json({ audit:"vendor "+vendor.id,data: vendor });
    }
    if (body.kind !== "stage" || !Object.hasOwn(statuses, body.status))
      throw new InvalidEntry("Select a stage status.");
    const data = {
      name,
      status: body.status as keyof typeof statuses,
      budget:
        body.budget === "" || body.budget == null
          ? null
          : amount(body.budget, true),
    };
    const stage = id
      ? await prisma.constructionStage.update({
          where: { id, projectId },
          data,
        })
      : await prisma.constructionStage.create({ data: { projectId, ...data } });
    return Response.json({ audit:"stage "+stage.id,data: plain(stage) });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return failure(new InvalidEntry("This name is already in use."));
    return failure(e);
  }
}

export const POST=protect("EDITOR",handlePOST)
