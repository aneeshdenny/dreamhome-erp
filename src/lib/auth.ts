import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash } from "node:crypto";
import type { Role } from "@prisma/client";
import { db, transaction, prisma } from "./prisma";
export const cookie = "dream_session";
export const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export const error = (message: string, status = 400) =>
  Response.json({ message }, { status });
const levels = { VIEWER: 0, EDITOR: 1, ADMIN: 2 };
export async function currentUser() {
  const token = (await cookies()).get(cookie)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: {
      tokenHash: digest(token),
      expiresAt: { gt: new Date() },
      user: { active: true },
    },
    select: {
      user: {
        select: {
          id: true,
          email: true,
          role: true,
          displayName: true,
          language: true,
          theme: true,
          avatar: true,
        },
      },
    },
  });
  return session?.user ?? null;
}
export async function requirePage(role: Role) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (levels[user.role] < levels[role]) redirect("/");
  return user;
}
export async function sameOrigin() {
  const h = await headers();
  const host = h.get("host");
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host ?? "");
  const origin = h.get("origin");
  return (
    !!origin &&
    (process.env.APP_ORIGIN
      ? origin === process.env.APP_ORIGIN
      : origin === "https://" + host || (local && origin === "http://" + host))
  );
}
class Rollback {
  constructor(readonly response: Response) {}
}
export function protect<A extends unknown[]>(
  minimum: Role,
  handler: (...args: A) => Promise<Response>,
) {
  return async (...args: A): Promise<Response> => {
    const user = await currentUser();
    if (!user) return error("Sign in required", 401);
    if (levels[user.role] < levels[minimum])
      return error("Insufficient permissions", 403);
    const req = args[0] as Request;
    if (!req || ["GET", "HEAD"].includes(req.method)) {
      const response = await handler(...args);
      response.headers.set("Cache-Control", "private, no-store");
      return response;
    }
    if (!(await sameOrigin())) return error("Invalid origin", 403);
    try {
      return await db.$transaction(
        (tx) =>
          transaction.run(tx, async () => {
            const response = await handler(...args);
            if (!response.ok) throw new Rollback(response);
            const url = new URL(req.url);
            const body = await response
              .clone()
              .json()
              .catch(() => null);
            const detail =
              body?.audit ?? body?.data?.id ?? url.searchParams.get("file");
            await tx.auditLog.create({
              data: {
                actor: user.email,
                action: req.method,
                target:
                  url.pathname +
                  (typeof detail === "string"
                    ? " " + detail.slice(0, 254)
                    : ""),
              },
            });
            return response;
          }),
        { timeout: 30000 },
      );
    } catch (e) {
      if (e instanceof Rollback) return e.response;
      console.error(
        "Write transaction failed",
        e instanceof Error ? e.name : "Unknown",
      );
      return error("Could not commit changes", 500);
    }
  };
}
