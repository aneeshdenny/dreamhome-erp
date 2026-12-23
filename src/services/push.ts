import webpush from "web-push";
import { prisma } from "@/lib/prisma";
import { events, feed } from "./notifications";
import { day } from "./finance/report";

export function pushConfig() {
  const {
    VAPID_PUBLIC_KEY: publicKey,
    VAPID_PRIVATE_KEY: privateKey,
    VAPID_SUBJECT: subject,
  } = process.env;
  return publicKey && privateKey && subject
    ? { publicKey, privateKey, subject }
    : null;
}

// Only contact known push providers. Subscription data comes from a browser.
export function subscription(value: unknown) {
  if (
    !value ||
    typeof value !== "object" ||
    !("endpoint" in value) ||
    !("keys" in value)
  )
    return null;
  const { endpoint, keys } = value;
  if (
    typeof endpoint !== "string" ||
    endpoint.length > 1800 ||
    !keys ||
    typeof keys !== "object" ||
    !("p256dh" in keys) ||
    !("auth" in keys)
  )
    return null;
  const { auth, p256dh } = keys;
  if (
    typeof auth !== "string" ||
    typeof p256dh !== "string" ||
    !/^[\w-]{22}$/.test(auth) ||
    !/^[\w-]{87}$/.test(p256dh) ||
    Buffer.from(p256dh, "base64url")[0] !== 4
  )
    return null;
  try {
    const url = new URL(endpoint);
    const allowed =
      [
        "fcm.googleapis.com",
        "updates.push.services.mozilla.com",
        "push.services.mozilla.com",
        "web.push.apple.com",
        "push.apple.com",
      ].includes(url.hostname) ||
      url.hostname.endsWith(".push.apple.com") ||
      url.hostname.endsWith(".notify.windows.com");
    if (
      !allowed ||
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      url.hash ||
      url.pathname.length < 2 ||
      url.href !== endpoint
    )
      return null;
    return { endpoint, p256dh, auth };
  } catch {
    return null;
  }
}

export async function sendDigest(
  now = new Date(),
  send = webpush.sendNotification,
) {
  const date = day(now);
  const vapidDetails = pushConfig();
  if (!vapidDetails || now < new Date(date + "T09:00:00+05:30")) return 0;
  const devices = await prisma.pushDevice.findMany({
    where: {
      user: { active: true },
      OR: [{ lastBatch: null }, { lastBatch: { not: date } }],
    },
    include: { user: { select: { id: true, role: true, language: true } } },
  });
  if (!devices.length) return 0;
  const notices = await events(date);
  let accepted = 0;
  for (const d of devices) {
    const info = {
      endpoint: d.endpoint,
      keys: { auth: d.auth, p256dh: d.p256dh },
    };
    if (
      !subscription(info) ||
      !(await feed(d.user, notices)).some((row) => !row.read)
    )
      continue;
    // Claim one daily digest for this device before calling the service.
    const claimed = await prisma.pushDevice.updateMany({
      where: {
        id: d.id,
        userId: d.userId,
        user: { active: true },
        lastBatch: d.lastBatch,
      },
      data: { lastBatch: date, status: "SENDING" },
    });
    if (!claimed.count) continue;
    const where = { id: d.id, userId: d.userId, lastBatch: date };
    try {
      // No records, amounts or account names on the lock screen.
      await send(info, JSON.stringify({ language: d.user.language }), {
        vapidDetails,
        TTL: 3600,
        timeout: 10000,
      });
      await prisma.pushDevice.updateMany({
        where,
        data: { status: "ACCEPTED" },
      });
      accepted++;
    } catch (e) {
      const code = e instanceof webpush.WebPushError ? e.statusCode : null;
      if (code === 404 || code === 410)
        await prisma.pushDevice.deleteMany({ where });
      else
        await prisma.pushDevice.updateMany({
          where,
          data: { status: "FAILED" },
        });
    }
  }
  return accepted;
}
