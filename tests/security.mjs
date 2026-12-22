import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { origin, login, cookie } from "./session.mjs";
async function check(
  path,
  status,
  session = "",
  method = "GET",
  body,
  source = origin,
) {
  const res = await fetch(origin + path, {
    method,
    headers: {
      cookie: session,
      origin: source,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    redirect: "manual",
  });
  assert.equal(res.status, status, method + " " + path);
  return res;
}
for (const path of [
  "/",
  "/loans",
  "/contributions",
  "/settings",
  "/expenses",
  "/planning",
  "/reports",
  "/admin",
  "/construction",
  "/funding-sources",
]) {
  assert.equal((await check(path, 307)).headers.get("location"), "/login");
}
for (const path of [
  "expenses",
  "expense-payments",
  "dashboard/summary",
  "planning",
  "reports",
  "expenses/one/receipts",
  "funding-sources",
  "expense-categories",
])
  await check("/api/" + path, 401);
await check("/api/expenses", 401, "dream_session=fake", "POST", {});
await check("/api/users", 403, cookie, "POST", {}, "https://other.example");
const password = randomBytes(18).toString("hex");
for (const role of ["VIEWER", "EDITOR"]) {
  const email = role.toLowerCase() + "@example.test";
  await check("/api/users", 201, cookie, "POST", { email, password, role });
  const token = await login(email, password);
  await check("/api/expenses", 200, token);
  await check("/admin", 307, token);
  await check("/planning", 200, token);
  await check("/api/planning", 403, token, "POST", {});
  await check("/api/settlements", 403, token, "POST", {
    projectId: "home",
    kind: "void",
    id: "x",
  });
  await check("/api/users", 403, token, "POST", {});
  await check("/api/settings", 403, token, "POST", {});
  await check("/api/restore", 403, token, "POST", {});
  await check("/api/expenses/two", 403, token, "DELETE");
  await check("/api/expenses", role === "EDITOR" ? 201 : 403, token, "POST", {
    title: "Role test",
    amount: 5,
  });
  if (role === "EDITOR") {
    await check("/api/session", 200, token, "DELETE");
  } else {
    const { PrismaClient } = await import("@prisma/client");
    const { PrismaPg } = await import("@prisma/adapter-pg");
    const db = new PrismaClient({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
    });
    const { id } = await db.appUser.findUniqueOrThrow({ where: { email } });
    await db.$disconnect();
    await check("/api/users", 200, cookie, "POST", {
      id,
      email,
      role,
      status: "disabled",
    });
  }
  await check("/api/expenses", 401, token);
}
for (let i = 0; i < 6; i++)
  await check("/api/session", i === 5 ? 429 : 401, "", "POST", {
    email: "missing@example.test",
    password,
  });
const html = await (await check("/admin", 200, cookie)).text();
assert.ok(
  html.includes("LOGIN FAILED") &&
    html.includes("/api/restore") &&
    !html.includes(password),
);
console.log(
  "PASS: protected pages and APIs, roles, origins, session revocation, throttling and audit history",
);
