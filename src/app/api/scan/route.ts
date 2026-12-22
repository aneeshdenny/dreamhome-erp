import { protect, error } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { receiptLimit } from "@/lib/tracking";
import { dateOf, text, siteFailure } from "@/services/site/common";
import { currentProject } from "@/services/finance/service";
import { amount } from "@/services/finance/money";
import { categoryFor } from "@/services/automation/categories";
import { fields, readReceipt } from "@/services/automation/scan";

export const POST = protect("EDITOR", async (request: Request) => {
  try {
    const length = Number(request.headers.get("content-length"));
    if (
      !Number.isSafeInteger(length) ||
      length <= 0 ||
      length > receiptLimit + 16384
    )
      return error("Choose a file up to 5 MiB.", 413);
    const project = await currentProject();
    if (!project) return error("Create a project first.");
    const projectId = project.id;
    const form = await request.formData().catch(() => null);
    if (!form) return error("Upload a receipt.");
    const existing = form.get("id");
    if (existing) {
      const row = await prisma.receipt.findFirst({
        where: {
          id: text(existing),
          deletedAt: null,
          expense: { projectId, deletedAt: null },
        },
        select: { content: true },
      });
      if (!row) return error("Receipt unavailable.", 404);
      const raw = await readReceipt(row.content);
      return Response.json({
        data: { ...fields(raw), raw },
        audit: "scan " + existing,
      });
    }
    const file = form.get("receipt");
    if (!(file instanceof File) || !file.size || file.size > receiptLimit)
      return error("Choose a file up to 5 MiB.");
    const content = Buffer.from(await file.arrayBuffer());
    const mime =
      content.subarray(0, 5).toString() === "%PDF-"
        ? "application/pdf"
        : content.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
          ? "image/png"
          : content.subarray(0, 3).toString("hex") === "ffd8ff"
            ? "image/jpeg"
            : null;
    if (!mime || file.type !== mime)
      return error("Use a valid PNG, JPEG or PDF receipt.", 415);
    if (form.get("action") !== "save") {
      const raw = await readReceipt(content);
      const draft = fields(raw);
      return Response.json({
        data: { ...draft, raw, categoryId: await categoryFor(projectId, raw) },
        audit: "preview",
      });
    }
    const title = text(form.get("title"));
    const total = amount(form.get("amount"));
    const categoryId = text(form.get("categoryId"), 120, false) || null;
    if (categoryId)
      await prisma.expenseCategory.findUniqueOrThrow({
        where: { id: categoryId },
      });
    const dueDate = form.get("dueDate")
      ? dateOf(form.get("dueDate"), true)
      : null;
    const date = form.get("date") ? dateOf(form.get("date")) : null;
    const note = [
      date ? "Receipt date " + date.toISOString().slice(0, 10) : "",
      text(form.get("note"), 1000, false),
    ]
      .filter(Boolean)
      .join("\n");
    const name =
      file.name
        .slice(0, 150)
        .replace(/[\\/\u0000-\u001f]/g, "_")
        .replace(/\.[^.]*$/, "") +
      "." +
      { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg" }[
        mime
      ];
    const row = await prisma.expense.create({
      data: {
        title,
        categoryId,
        projectId,
        dueDate,
        note,
        amount: total,
        dueAmount: total,
        receipts: { create: { name, mime, size: file.size, content } },
      },
      select: { id: true },
    });
    return Response.json(
      { data: row, audit: "create " + row.id },
      { status: 201 },
    );
  } catch (e) {
    return siteFailure(e);
  }
});
