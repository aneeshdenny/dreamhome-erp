import { db } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // Exercise the same pool and schema as the app without selecting any user data.
    await db.$queryRaw`SELECT u."language", e."quickKey", d."lastBatch", r."event"
      FROM "AppUser" u, "Expense" e, "PushDevice" d, "NoticeRead" r LIMIT 0`;
    return Response.json({ status: "ready" });
  } catch {
    return Response.json({ status: "unavailable" }, { status: 503 });
  }
}
