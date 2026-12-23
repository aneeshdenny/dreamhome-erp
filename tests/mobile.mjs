import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { randomBytes, randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { fetch, origin, login } from "./session.mjs";
import webpush from "web-push";

assert.equal(new URL(process.env.DATABASE_URL).host, "127.0.0.1:59191");
async function request(path, data, status = 200, token) {
  const res = await fetch(origin + "/api/" + path, {
    method: data ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { cookie: token } : {}),
    },
    body: JSON.stringify(data),
  });
  assert.ok([status].flat().includes(res.status), path + " HTTP " + res.status);
  if (!data) assert.match(res.headers.get("cache-control"), /no-store/);
  return res.json();
}
const publicFile = async (path) => {
  const res = await globalThis.fetch(origin + path, { redirect: "manual" });
  assert.equal(res.status, 200, path);
  return res;
};
const manifest = await (await publicFile("/manifest.webmanifest")).json();
assert.equal(manifest.display, "standalone");
assert.equal(manifest.start_url, "/");
for (const icon of manifest.icons) {
  const buffer = Buffer.from(await (await publicFile(icon.src)).arrayBuffer());
  assert.equal(buffer.readUInt32BE(16), Number(icon.sizes.split("x")[0]));
}
for (const path of [
  "/offline.html",
  "/offline.js",
  "/offline.css",
  "/ml.woff2",
])
  await publicFile(path);
assert.match(
  (await publicFile("/sw.js")).headers.get("cache-control"),
  /no-store/,
);
for (const path of ["/profile", "/notifications"])
  assert.equal(
    (await globalThis.fetch(origin + path, { redirect: "manual" })).status,
    307,
  );
for (const path of ["search?q=ab", "offline", "notifications", "push"])
  assert.equal((await globalThis.fetch(origin + "/api/" + path)).status, 401);
console.log(
  "PASS: manifest, icons, offline shell, protected endpoints and pages",
);

await request("profile", { role: "ADMIN" }, 400);
await request("profile", { theme: "invalid" }, 400);
await request("profile", {
  displayName: "Manager",
  language: "ml",
  theme: "dark",
  avatar: "plum",
});
const snapshot = await request("offline");
assert.equal(snapshot.language, "ml");
assert.equal(snapshot.theme, "dark");
assert.ok(snapshot.expenses.length > 0);
assert.equal(snapshot.editor, true);
const page = await (await fetch(origin + "/")).text();
assert.ok(
  page.includes('lang="ml"') &&
    page.includes("നിർമാണ അവലോകനം") &&
    page.includes("Manager"),
);
await request("profile", {
  displayName: "",
  language: "en",
  theme: "light",
  avatar: "teal",
});
const reader = {
  email: "reader8@example.test",
  password: randomBytes(18).toString("hex"),
  role: "VIEWER",
};
await request("users", reader, 201);
const cookie = await login(reader.email, reader.password);
await request("profile", { role: "ADMIN" }, 400, cookie);
await request(
  "profile",
  { displayName: "Reader", language: "ml" },
  200,
  cookie,
);
assert.equal((await request("offline")).language, "en");
const other = await request("offline", undefined, 200, cookie);
assert.equal(other.editor, false);
const draft = {
  owner: snapshot.owner,
  projectId: snapshot.projectId,
  title: "മരം delivery",
  note: "Mobile test",
  amount: "24.30",
  id: randomUUID(),
};
await request("offline", draft, 403, cookie);
await request("offline", { ...draft, owner: other.owner }, 403);
await request("offline", { ...draft, projectId: "missing" }, 400);
await request("offline", { ...draft, amount: "-1" }, 400);
const results = await Promise.all([
  request("offline", draft, [200, 201]),
  request("offline", draft, [200, 201]),
]);
assert.equal(results[0].data.id, results[1].data.id);
await request("offline", { ...draft, title: "New" }, 409);
const search = async (q) =>
  (await request("search?q=" + encodeURIComponent(q))).data;
assert.equal((await search("മരം")).length, 1);
assert.ok((await search("mortgage")).some((r) => r.kind === "Loans"));
assert.ok((await search("Alex")).some((r) => r.kind === "Contributions"));
assert.equal((await search("m")).length, 0);
assert.ok(!(await search("%%")).some((r) => r.name === "Mortgage"));
console.log(
  "PASS: account preferences, Malayalam rendering, search, role checks and duplicate-safe offline drafts",
);

const alerts = async (token) =>
  (await request("notifications", undefined, 200, token)).data;
assert.ok((await alerts()).some((n) => n.label === "Report ready"));
assert.ok(!(await alerts(cookie)).some((n) => n.label === "Report ready"));
const { key } = (await alerts(cookie))[0];
await request("notifications", { all: true }, 200, cookie);
assert.ok((await alerts(cookie)).every((n) => n.read));
assert.ok((await alerts()).every((n) => !n.read));
await request("notifications", { key, unread: true }, 200, cookie);
assert.equal((await alerts(cookie)).filter((r) => !r.read).length, 1);
await request("notifications", { key: "invalid" }, 404);
await request("notifications", { key });
const { publicKey } = await request("push");
assert.ok(publicKey);
const subscription = {
  endpoint: "https://fcm.googleapis.com/fcm/send/test-" + randomUUID(),
  keys: {
    auth: randomBytes(16).toString("base64url"),
    p256dh: webpush.generateVAPIDKeys().publicKey,
  },
};
const consent = { subscription, publicKey, consent: true };
await request("push", { ...consent, consent: false }, 400);
await request(
  "push",
  {
    ...consent,
    subscription: { ...subscription, endpoint: "https://example.test/push" },
  },
  400,
);
const { device } = await request("push", consent);
assert.equal((await request("push", consent)).device, device);
await request("push", consent, 409, cookie);
await request("push", { remove: true, id: device }, 200, cookie);
assert.equal((await request("push?device=" + device)).status, "READY");
assert.equal(
  (await request("push?device=" + device, undefined, 200, cookie)).status,
  null,
);
await request("push", { remove: true, id: device });
assert.equal((await request("push?device=" + device)).status, null);
await request("push", consent);
console.log(
  "PASS: scoped inbox, read/unread, push consent, subscription ownership and removal",
);

// Exercise the shipped worker without registering a real push subscription.
async function notificationTest() {
  const handlers = {};
  const notices = [];
  const opened = [];
  const self = {
    location: { origin },
    addEventListener(name, listener) {
      handlers[name] = listener;
    },
    registration: {
      async showNotification(title, options) {
        notices.push({ title, ...options });
      },
    },
    clients: {
      async matchAll() {
        return [];
      },
      async openWindow(url) {
        opened.push(url);
      },
    },
  };
  runInNewContext(readFileSync("public/sw.js", "utf8"), { self, URL });
  async function dispatch(name, event) {
    let task;
    handlers[name]({
      ...event,
      waitUntil(promise) {
        task = promise;
      },
    });
    assert.ok(task);
    await task;
  }
  for (const language of ["en", "ml"]) {
    await dispatch("push", {
      data: { json: () => ({ language, body: "Private bill ₹300" }) },
    });
  }
  assert.equal(notices.length, 2);
  assert.equal(notices[0].title, "DreamHome ERP");
  assert.match(notices[0].body, /Open the app/);
  assert.match(notices[1].body, /അറിയിപ്പുകൾ/);
  assert.doesNotMatch(JSON.stringify(notices), /Private bill|₹300/);
  let closed = false;
  await dispatch("notificationclick", {
    notification: {
      close() {
        closed = true;
      },
    },
  });
  assert.ok(closed);
  assert.deepEqual(opened, [new URL("/notifications", origin).href]);
  console.log(
    "PASS: English and Malayalam service worker messages and notification click destination",
  );
}
await notificationTest();
