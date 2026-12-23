import { currentUser, protect, error } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hash, validEmail, validPassword } from "@/lib/password";
import { Role } from "@prisma/client";
export const POST = protect("ADMIN", async (request: Request) => {
  const data = await request.json().catch(() => null);
  const email = validEmail(data?.email);
  const role = data?.role;
  if (!email || !Object.values(Role).includes(role))
    return error("Enter a valid email and role");
  const password = data.password;
  if ((!data.id || password) && !validPassword(password))
    return error("Use a password with 12–128 characters");
  const passwordHash = password ? await hash(password) : undefined;
  if (!data.id && passwordHash) {
    if (await prisma.appUser.findUnique({ where: { email } }))
      return error("Account already exists", 409);
    await prisma.appUser.create({ data: { email, passwordHash, role } });
    return Response.json(
      { audit: "Create " + email + " " + role },
      { status: 201 },
    );
  }
  const id = data.id;
  if (typeof id !== "string" || !["enabled", "disabled"].includes(data.status))
    return error("Invalid account");
  const active = data.status === "enabled";
  if ((await currentUser())?.id === id && (!active || role !== "ADMIN"))
    return error("You cannot disable or demote yourself");
  await prisma.appUser.update({
    where: { id, email },
    data: { role, active, passwordHash },
  });
  await prisma.session.deleteMany({ where: { userId: id } });
  await prisma.pushDevice.deleteMany({ where: { userId: id } });
  return Response.json({
    audit: [
      email,
      role,
      data.status,
      passwordHash ? "password reset" : "",
    ].join(" "),
  });
});
