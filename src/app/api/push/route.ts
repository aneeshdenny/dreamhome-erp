import { protect, error, currentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pushConfig, subscription } from "@/services/push";

export const GET = protect("VIEWER", async (request: Request) => {
  const user = (await currentUser())!;
  const id = new URL(request.url).searchParams.get("device");
  const device = id
    ? await prisma.pushDevice.findFirst({
        where: { id, userId: user.id },
        select: { status: true },
      })
    : null;
  return Response.json({
    publicKey: pushConfig()?.publicKey ?? null,
    status: device?.status ?? null,
  });
});
export const POST = protect("VIEWER", async (request: Request) => {
  const user = (await currentUser())!;
  const input = await request.json().catch(() => null);
  if (input?.remove === true && typeof input.id === "string") {
    await prisma.pushDevice.deleteMany({
      where: { id: input.id, userId: user.id },
    });
    return Response.json({ audit: "push off" });
  }
  const data = subscription(input?.subscription);
  if (!data || input?.consent !== true) return error("Invalid subscription.");
  const config = pushConfig();
  if (!config || input.publicKey !== config.publicKey)
    return error("Push configuration unavailable. Reload the page.", 409);
  const existing = await prisma.pushDevice.findUnique({
    where: { endpoint: data.endpoint },
  });
  if (existing && existing.userId !== user.id)
    return error("Renew this device subscription.", 409);
  if (
    !existing &&
    (await prisma.pushDevice.count({ where: { userId: user.id } })) >= 20
  )
    return error("Device limit reached.", 409);
  const device = existing
    ? await prisma.pushDevice.update({
        where: { id: existing.id, userId: user.id },
        data: { ...data, status: "READY" },
      })
    : await prisma.pushDevice.create({ data: { ...data, userId: user.id } });
  return Response.json({ device: device.id, audit: "push on" });
});
