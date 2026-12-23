import { protect, error, currentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { feed } from "@/services/notifications";

export const GET = protect("VIEWER", async () =>
  Response.json({ data: await feed((await currentUser())!) }),
);
export const POST = protect("VIEWER", async (request: Request) => {
  const user = (await currentUser())!;
  const data = await request.json().catch(() => null);
  const rows = (await feed(user)).filter(
    (row) => row.key === data?.key || data?.all === true,
  );
  if (!rows.length) return error("No matching alerts.", 404);
  if (data.unread === true)
    await prisma.noticeRead.deleteMany({
      where: { userId: user.id, event: { in: rows.map((r) => r.key) } },
    });
  else
    await prisma.noticeRead.createMany({
      data: rows.map((r) => ({ userId: user.id, event: r.key })),
      skipDuplicates: true,
    });
  return Response.json({ audit: "notice preferences" });
});
