import { protect, currentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { currentProject } from "@/services/finance/service";
import { amount, InvalidEntry } from "@/services/finance/money";
import { statuses } from "@/lib/tracking";
import { lockProject } from "@/services/project";
import { dateOf, iso, saved, siteFailure, text } from "@/services/site/common";

export const POST = protect("EDITOR", async (request: Request) => {
  try {
    const body = await request.json().catch(() => null);
    const project = await currentProject();
    if (!project || !body)
      throw new InvalidEntry("Create a project in Settings first.");
    const projectId = await lockProject(body.projectId ?? project.id);
    const name = text(body.name);
    const id = body.id ? text(body.id) : null;
    if (body.kind === "vendor") {
      const data = {
        name,
        contractor: body.role === "contractor",
        phone: text(body.phone, 40, false) || null,
        trade: text(body.trade, 100, false) || null,
      };
      if (
        id &&
        !data.contractor &&
        (await prisma.quotation.count({ where: { projectId, vendorId: id } }))
      )
        throw new InvalidEntry(
          "Keep the contractor role for vendors with quotation history.",
        );
      const vendor = id
        ? await prisma.vendor.update({ where: { id, projectId }, data })
        : await prisma.vendor.create({ data: { projectId, ...data } });
      return saved("vendor", vendor);
    }
    if (body.kind !== "stage")
      throw new InvalidEntry("Choose a stage or vendor.");
    const old = id
      ? await prisma.constructionStage.findFirstOrThrow({
          where: { id, projectId },
        })
      : null;
    let status: keyof typeof statuses;
    let progress: number | null;
    // Older clients echo the whole record while editing only the status.
    const statusOnly =
      old &&
      body.status !== undefined &&
      body.status !== old.status &&
      body.progress === old.progress;
    if (!statusOnly && body.progress != null && body.progress !== "") {
      if (
        !/^\d{1,3}$/.test(String(body.progress)) ||
        Number(body.progress) > 100
      )
        throw new InvalidEntry("Use a whole percentage from 0 to 100.");
      progress = Number(body.progress);
      status =
        progress === 0
          ? "PLANNED"
          : progress === 100
            ? "COMPLETED"
            : "IN_PROGRESS";
    } else {
      if (
        typeof body.status !== "string" ||
        !Object.hasOwn(statuses, body.status)
      )
        throw new InvalidEntry("Choose a stage status or progress.");
      status = body.status as keyof typeof statuses;
      progress =
        status === "COMPLETED"
          ? 100
          : status === "PLANNED"
            ? 0
            : old?.status === "IN_PROGRESS"
              ? old.progress
              : null;
    }
    const startDate =
      body.startDate === undefined
        ? (old?.startDate ?? null)
        : body.startDate
          ? dateOf(body.startDate, true)
          : null;
    const endDate =
      body.endDate === undefined
        ? (old?.endDate ?? null)
        : body.endDate
          ? dateOf(body.endDate, true)
          : null;
    if (
      !!startDate !== !!endDate ||
      (startDate && endDate && startDate > endDate)
    )
      throw new InvalidEntry(
        "Provide both dates in order, or leave both blank.",
      );
    const budget =
      body.budget === undefined
        ? (old?.budget ?? null)
        : body.budget === "" || body.budget === null
          ? null
          : amount(body.budget, true);
    const data = { name, status, progress, startDate, endDate, budget };
    const stage = id
      ? await prisma.constructionStage.update({
          where: { id, projectId },
          data,
        })
      : await prisma.constructionStage.create({ data: { projectId, ...data } });
    if (!old || old.progress !== progress || old.status !== status)
      await prisma.stageUpdate.create({
        data: {
          stageId: stage.id,
          progress,
          status,
          author: (await currentUser())!.email,
        },
      });
    return saved("stage", {
      ...stage,
      startDate: startDate && iso(startDate),
      endDate: endDate && iso(endDate),
    });
  } catch (e) {
    return siteFailure(e);
  }
});
