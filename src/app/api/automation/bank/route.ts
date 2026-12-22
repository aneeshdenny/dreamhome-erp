import { protect, error } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { statementRows, reconcile } from "@/services/automation/bank";
import { lockProject } from "@/services/project";
import { siteFailure, text, iso } from "@/services/site/common";
import { sum } from "@/services/finance/money";

export const POST = protect("ADMIN", async (request: Request) => {
  try {
    if (
      request.headers.get("content-type")?.startsWith("multipart/form-data")
    ) {
      const size = Number(request.headers.get("content-length"));
      if (!size || size > 1048576 + 16384)
        return error("Use a CSV up to 1 MiB.", 413);
      const form = await request.formData().catch(() => null);
      const file = form?.get("statement");
      if (
        !form ||
        !(file instanceof File) ||
        file.size > 1048576 ||
        !file.name.toLowerCase().endsWith(".csv")
      )
        return error("Choose a CSV up to 1 MiB.");
      const account = text(form.get("account"), 60).toLowerCase();
      const projectId = await lockProject(form.get("projectId"));
      const { lines, skipped } = statementRows(
        await file.text(),
        projectId,
        account,
      );
      if (form.get("action") === "preview") {
        const known = await prisma.bankLine.findMany({
          where: {
            projectId,
            account,
            fingerprint: { in: lines.map((l) => l.fingerprint) },
          },
          select: { fingerprint: true },
        });
        const seen = new Set(known.map((l) => l.fingerprint));
        const fresh = lines.filter((l) => !seen.has(l.fingerprint));
        return Response.json({
          data: {
            skipped,
            newCount: fresh.length,
            duplicates: seen.size,
            total: sum(fresh).toFixed(2),
            sample: fresh.slice(0, 5).map((l) => ({
              date: iso(l.date),
              description: l.description,
              amount: l.amount.toFixed(2),
            })),
          },
          audit: "preview",
        });
      }
      if (form.get("action") !== "import")
        return error("Preview the statement first.");
      const { count } = await prisma.bankLine.createMany({
        data: lines,
        skipDuplicates: true,
      });
      return Response.json({
        message:
          count +
          " debits imported. " +
          (lines.length - count) +
          " duplicates skipped.",
        audit: "import " + count,
      });
    }
    const body = await request.json().catch(() => null);
    const projectId = await lockProject(body?.projectId);
    const id = text(body.id);
    await reconcile(projectId, id, body.kind, body.payment);
    return Response.json({ audit: body.kind + " " + id });
  } catch (e) {
    return siteFailure(e);
  }
});
