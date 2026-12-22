import { protect, error } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { currentProject } from "@/services/finance/service";
import { filename } from "@/services/automation/worker";
export const GET = protect("ADMIN", async (request: Request) => {
  const project = await currentProject();
  if (!project) return error("Create a project first.");
  const row = await prisma.reportFile.findFirst({
    where: {
      id: new URL(request.url).searchParams.get("id") ?? "",
      projectId: project.id,
    },
  });
  if (!row) return error("Report not found.", 404);
  return new Response(new Uint8Array(row.content), {
    headers: {
      "Content-Type":
        row.format === "pdf"
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition":
        'attachment; filename="' +
        filename(row.periodStart, row.periodEnd, row.format) +
        '"',
    },
  });
});
