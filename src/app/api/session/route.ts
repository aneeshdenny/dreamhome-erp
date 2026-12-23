import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cookie, digest, error, sameOrigin, checkBody } from "@/lib/auth";
import { validEmail, validPassword, verify } from "@/lib/password";
import { prisma } from "@/lib/prisma";
// Each password verification uses about 128 MiB. Bound concurrent work per process.
let authenticating = 0;
export async function POST(request: Request) {
  if (authenticating >= 2)
    return error("Sign-in is busy. Try again shortly.", 429);
  authenticating++;
  try {
    return await signIn(request);
  } catch (exception) {
    console.error(
      "Sign-in failed",
      exception instanceof Error ? exception.name : "Unexpected error",
    );
    return error("Sign-in is temporarily unavailable.", 503);
  } finally {
    authenticating--;
  }
}

async function signIn(request: Request) {
  if (!(await sameOrigin())) return error("Invalid origin", 403);
  const invalid = checkBody(request, 4096);
  if (invalid) return invalid;
  const data = await request.json().catch(() => null);
  const email = validEmail(data?.email);
  const denied = () => error("Invalid email or password", 401);
  if (!email || !validPassword(data?.password)) return denied();
  const now = new Date();
  await prisma.loginLimit.deleteMany({ where: { expiresAt: { lte: now } } });
  const key = digest(email);
  const limit = await prisma.loginLimit.upsert({
    where: { key },
    create: { key, attempts: 1, expiresAt: new Date(Date.now() + 900000) },
    update: { attempts: { increment: 1 } },
  });
  if (limit.attempts > 5) return error("Try again in 15 minutes", 429);
  const user = await prisma.appUser.findUnique({ where: { email } });
  if (!(await verify(data.password, user?.passwordHash)) || !user?.active) {
    await prisma.auditLog.create({
      data: { actor: "anonymous", action: "LOGIN FAILED", target: email },
    });
    return denied();
  }
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 8 * 3600000);
  await prisma.$transaction(async (tx) => {
    await tx.appUser.update({
      where: { id: user.id, passwordHash: user.passwordHash, active: true },
      data: { active: true },
    });
    await tx.loginLimit.deleteMany({ where: { key } });
    await tx.session.deleteMany({ where: { expiresAt: { lte: now } } });
    await tx.session.create({
      data: { userId: user.id, tokenHash: digest(token), expiresAt: expires },
    });
    await tx.auditLog.create({
      data: { actor: email, action: "LOGIN", target: "Session" },
    });
  });
  (await cookies()).set(cookie, token, {
    httpOnly: true,
    secure: request.headers.get("origin")?.startsWith("https://"),
    sameSite: "lax",
    expires,
    path: "/",
  });
  return Response.json({ ok: true });
}
export async function DELETE(request: Request) {
  if (!(await sameOrigin())) return error("Invalid origin", 403);
  const jar = await cookies();
  const tokenHash = digest(jar.get(cookie)?.value ?? "");
  await prisma.$transaction(async (tx) => {
    const session = await tx.session.findUnique({
      where: { tokenHash },
      select: { userId: true, user: { select: { email: true } } },
    });
    if (session) {
      const device = request.headers.get("X-Dream-Device");
      if (device)
        await tx.pushDevice.deleteMany({
          where: { id: device, userId: session.userId },
        });
      await tx.session.deleteMany({ where: { tokenHash } });
      await tx.auditLog.create({
        data: {
          actor: session.user.email,
          action: "LOGOUT",
          target: "Session",
        },
      });
    }
  });
  jar.delete(cookie);
  return Response.json({ ok: true });
}
