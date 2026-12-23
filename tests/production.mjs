import assert from "node:assert/strict";
import { origin, cookie } from "./session.mjs";
const check = async (path) => {
  const res = await fetch(origin + path, { headers: { cookie } });
  assert.equal(res.status, 200, path);
  assert.equal(res.headers.get("x-frame-options"), "DENY");
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("referrer-policy"), "same-origin");
  assert.equal(res.headers.has("x-powered-by"), false);
  assert.match(res.headers.get("cache-control"), /no-store/);
  return res;
};
const status = await fetch(origin + "/api/health");
assert.equal(status.status, 200);
assert.deepEqual(await status.json(), { status: "ready" });
await check("/api/health");
await check("/api/notifications");
async function policy() {
  const page = await check("/");
  const csp = page.headers.get("content-security-policy") || "";
  const nonce = csp.match(/'nonce-([^']+)'/)?.[1];
  assert.ok(nonce);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /script-src [^;]*'strict-dynamic'/);
  assert.ok((await page.text()).includes('nonce="' + nonce + '"'));
  return nonce;
}
assert.notEqual(await policy(), await policy());
for (const [path, size] of [
  ["/api/session", 5000],
  ["/api/offline", 135000],
]) {
  const response = await fetch(origin + path, {
    method: "POST",
    headers: { cookie, origin, "Content-Type": "application/json" },
    body: JSON.stringify({ note: "a".repeat(size) }),
  });
  assert.equal(response.status, 413, path);
}
const malformed = await fetch(origin + "/api/expenses", {
  method: "POST",
  headers: { cookie, origin, "Content-Type": "application/json" },
  body: "{",
});
assert.equal(malformed.status, 400);
console.log(
  "PASS: readiness, private responses, per-request CSP nonces and write limits",
);
