import {protect} from "@/lib/auth"
import { prisma } from "@/lib/prisma";
import { receiptLimit } from "@/lib/tracking";

type Context = { params: Promise<{ id: string }> };
function invalid(message: string, status = 400) {
  return Response.json({ message }, { status });
}

async function handlePOST(request: Request, { params }: Context) {
  const { id } = await params;
  const length = Number(request.headers.get("content-length"));
  if (
    !Number.isSafeInteger(length) ||
    length <= 0 ||
    length > receiptLimit + 16384
  )
    return invalid("Use a file up to 5 MiB.", 413);
  const data = await request.formData().catch(() => null);
  const file = data?.get("receipt");
  if (!(file instanceof File) || !file.size || file.size > receiptLimit)
    return invalid("Choose a nonempty receipt up to 5 MiB.");
  const content = Buffer.from(await file.arrayBuffer());
  const mime =
    content.subarray(0, 5).toString() === "%PDF-"
      ? "application/pdf"
      : content.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
        ? "image/png"
        : content.subarray(0, 3).toString("hex") === "ffd8ff"
          ? "image/jpeg"
          : null;
  if (!mime || mime !== file.type)
    return invalid("Upload a PDF, PNG or JPEG with a matching file type.", 415);
  if (
    !(await prisma.expense.findUnique({ where: { id,deletedAt:null }, select: { id: true } }))
  )
    return invalid("Expense not found.", 404);
  const name =
    Array.from(file.name)
      .slice(0, 150)
      .join("")
      .replace(/[\\/\u0000-\u001f]/g, "_")
      .replace(/\.[^.]*$/, "") +
    "." +
    { "image/png": "png", "image/jpeg": "jpg", "application/pdf": "pdf" }[mime];
  const receipt = await prisma.receipt.create({
    data: { expenseId: id, content, mime, name, size: file.size },
    select: { id: true, name: true, size: true },
  });
  return Response.json({ data: receipt }, { status: 201 });
}

async function handleGET(request: Request, { params }: Context) {
  const { id } = await params;
  const receiptId = new URL(request.url).searchParams.get("file");
  if (!receiptId) return invalid("Select a receipt.");
  const row = await prisma.receipt.findFirst({
    where: {deletedAt:null,expense:{deletedAt:null}, id: receiptId, expenseId: id },
  });
  if (!row) return invalid("Receipt not found.", 404);
  return new Response(new Uint8Array(row.content), {
    headers: {
      "Content-Type": row.mime,
      "Content-Disposition":
        "attachment; filename*=UTF-8''" + encodeURIComponent(row.name),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}

async function handleDELETE(request: Request, { params }: Context) {
  const { id } = await params;
  const receiptId = new URL(request.url).searchParams.get("file");
  if (!receiptId) return invalid("Select a receipt.");
  const deleted = await prisma.receipt.updateMany({data:{deletedAt:new Date()},
    where: {deletedAt:null,expense:{deletedAt:null}, id: receiptId, expenseId: id },
  });
  return deleted.count
    ? Response.json({ success: true })
    : invalid("Receipt not found.", 404);
}

export const POST=protect("EDITOR",handlePOST)

export const GET=protect("VIEWER",handleGET)

export const DELETE=protect("ADMIN",handleDELETE)
