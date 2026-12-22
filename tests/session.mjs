import assert from "node:assert/strict";
export const origin = "http://127.0.0.1:3192";
export async function login(email, password) {
  const res = await globalThis.fetch(origin + "/api/session", {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200);
  return res.headers.get("set-cookie").split(";")[0];
}
export const cookie = await login(
  process.env.ADMIN_EMAIL,
  process.env.ADMIN_PASSWORD,
);
export function fetch(url, options = {}) {
  assert.equal(new URL(url).origin, origin);
  return globalThis.fetch(url, {
    ...options,
    headers: { origin, cookie, ...options.headers },
  });
}
