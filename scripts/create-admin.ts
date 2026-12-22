import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { validEmail, validPassword, hash } from "../src/lib/password";
async function bootstrap() {
  const email = validEmail(process.env.ADMIN_EMAIL);
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !validPassword(password))
    throw Error("Supply ADMIN_EMAIL and ADMIN_PASSWORD (12–128 characters)");
  const passwordHash = await hash(password);
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(781901)`;
    if (await tx.appUser.count()) throw Error("Already initialized");
    await tx.appUser.create({ data: { email, passwordHash, role: "ADMIN" } });
    await tx.auditLog.create({
      data: { actor: "bootstrap", action: "CREATE ADMIN", target: email },
    });
  });
}
bootstrap().finally(() => prisma.$disconnect());
