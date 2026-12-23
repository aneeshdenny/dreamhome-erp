import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

assert.equal(new URL(process.env.DATABASE_URL).host, "127.0.0.1:59191");
const base = "http://127.0.0.1:3192";
// Use a disposable regular profile because Chrome disables installation in private contexts.
const context = await chromium.launchPersistentContext("", {
  channel: "chrome",
  viewport: { width: 1440, height: 960 },
  colorScheme: "light",
});
const page = await context.newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message.slice(0, 180)));
page.on("console", (message) => {
  if (
    message.type() === "error" &&
    /content security policy|hydration failed/i.test(message.text())
  )
    errors.push(message.text().slice(0, 180));
});
const btn = (name) => page.getByRole("button", { name, exact: true });
const go = async (path) => {
  await page.goto(base + path, { waitUntil: "domcontentloaded" });
  await page.locator("main").waitFor();
};
const shot = async (name) => {
  if (process.env.DEMO_DIR) {
    await page.evaluate(async () => {
      await Promise.all(
        document.getAnimations().map((a) => a.finished.catch(() => {})),
      );
    });
    await page.screenshot({
      path: process.env.DEMO_DIR + "/mobile-" + name + ".png",
    });
  }
};
async function submit(name, url) {
  const response = page.waitForResponse(
    (r) => r.url() === base + "/api/" + url && r.request().method() === "POST",
  );
  await btn(name).click();
  assert.ok((await response).ok(), name);
}
const overflow = [];
async function layout(path, lang) {
  await go(path);
  await page.evaluate(() => document.fonts.ready);
  if (lang === "ml") {
    const visible = await page.locator("main").innerText();
    assert.doesNotMatch(
      visible,
      /\b(?:Budget ₹|Sanctioned limit|Used for expenses|EMI contributions|Uncategorized|No stage assigned|unallocated|over budget|remaining|due)\b/,
      path,
    );
  }
  const width = await page.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  );
  if (width > 1) overflow.push([lang, path, width]);
}
try {
  await go("/");
  await page.locator("[name=email]").fill(process.env.ADMIN_EMAIL);
  await page.locator("[name=password]").fill(process.env.ADMIN_PASSWORD);
  await btn("Sign in").click();
  await page.waitForURL(base + "/");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const info = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    const cache = await caches.open("dreamhome-shell-v1");
    return {
      scope: reg.scope,
      paths: (await cache.keys()).map((req) => new URL(req.url).pathname),
    };
  });
  assert.equal(info.scope, base + "/");
  assert.ok(info.paths.includes("/offline.html"));
  assert.ok(
    info.paths.every(
      (p) => !p.startsWith("/api") && p !== "/" && p !== "/expenses",
    ),
  );
  const cdp = await context.newCDPSession(page);
  const install = await cdp.send("Page.getInstallabilityErrors");
  assert.deepEqual(install.installabilityErrors, []);
  await shot("dashboard");
  const chart = page
    .locator('[data-slot="card"]')
    .filter({ hasText: "Monthly expenses" })
    .first();
  await chart.getByRole("button", { name: "Paid", exact: true }).click();
  assert.equal(
    await chart
      .getByRole("button", { name: "Paid", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  await chart.locator("button[aria-label]").first().focus();
  const drill = await chart
    .getByRole("link", { name: /View expenses/ })
    .getAttribute("href");
  assert.match(drill, /expenses\?from=\d{4}-\d\d-\d\d/);
  await chart.getByRole("button", { name: "Due", exact: true }).click();
  await chart.scrollIntoViewIfNeeded();
  await shot("charts");
  await page.keyboard.press("Meta+k");
  const search = page.getByRole("combobox", { name: "Search", exact: true });
  await search.fill("Mortgage");
  await page
    .getByRole("option", { name: /Mortgage/ })
    .first()
    .waitFor();
  await page.keyboard.press("Enter");
  await page.waitForURL(/loans#loan-/);
  await page.keyboard.press("Control+k");
  await search.waitFor();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  await btn("Quick expense").click();
  await page.locator("[role=dialog] input[name=title]").fill("Mobile lighting");
  await page.locator("[role=dialog] input[name=amount]").fill("220.25");
  await shot("quick");
  await submit("Save expense", "offline");
  await page.getByText("Expense saved", { exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await go("/notifications");
  await btn("Mark all as read").click();
  await btn("Unread (0)").waitFor();
  await btn("Mark as unread").first().click();
  await btn("Unread (1)").waitFor();
  await submit("Use dark mode", "profile");
  await page.waitForFunction(() =>
    document.documentElement.classList.contains("dark"),
  );
  await go("/profile");
  await btn("Use light mode").waitFor();
  await page.locator("[name=displayName]").fill("Mobile Tester");
  await page.locator("[name=language]").selectOption("ml");
  await page.locator("button[aria-label=blue]").click();
  await submit("Save profile", "profile");
  await page.waitForFunction(() => document.documentElement.lang === "ml");
  await page
    .locator("main")
    .getByText("എന്റെ പ്രൊഫൈൽ", { exact: true })
    .first()
    .waitFor();
  await shot("profile-ml");
  await layout("/", "ml");
  await page.getByText("നിർമാണ അവലോകനം", { exact: true }).waitFor();
  await shot("ml");
  for (const path of [
    "/expenses",
    "/construction",
    "/planning",
    "/automation",
    "/loans",
    "/reports",
    "/notifications",
    "/funding-sources",
    "/settings",
    "/admin",
    "/contributions",
  ])
    await layout(path, "ml");
  await go("/profile");
  await page.locator("[name=language]").selectOption("en");
  await page.locator("[name=theme]").selectOption("light");
  await submit("പ്രൊഫൈൽ സൂക്ഷിക്കുക", "profile");
  await page.waitForFunction(() => document.documentElement.lang === "en");
  await btn("Use dark mode").waitFor();
  await shot("profile");
  await page.setViewportSize({ width: 360, height: 800 });
  for (const path of [
    "/",
    "/profile",
    "/expenses",
    "/construction",
    "/planning",
    "/automation",
    "/loans",
    "/reports",
    "/notifications",
    "/funding-sources",
    "/admin",
    "/settings",
    "/contributions",
  ])
    await layout(path, "en");
  console.log("Phone overflow", JSON.stringify(overflow));
  await go("/");
  await shot("en");
  await btn("Open navigation").click();
  await shot("menu");
  await page.keyboard.press("Escape");
  await go("/offline.html");
  const pass = randomUUID();
  const unlock = async (password) => {
    await page.fill("#pass", password);
    await page.click("#submit");
  };
  await page.fill("#confirm", pass);
  await unlock(pass);
  await page.locator("#open").waitFor();
  assert.ok(
    (await page.locator("#recent").innerText()).includes("Mobile lighting"),
  );
  await page.click("#lock");
  // Block outbound requests from the service worker too. Chrome can run its
  // network stack separately from a tab's offline emulation.
  const disconnect = (route) => route.abort("internetdisconnected");
  await context.route("**/*", disconnect);
  await context.setOffline(true);
  await go("/expenses");
  await page.locator("#unlock").waitFor();
  await unlock("incorrect passphrase");
  await page.getByText(/Cannot unlock/).waitFor();
  await unlock(pass);
  await page.locator("#open").waitFor();
  await page.fill("#title", "Offline timber");
  await page.fill("#amount", "920.50");
  await page.locator("#draft button").click();
  await page.getByText("Draft saved on this device.").waitFor();
  await shot("offline");
  const cipher = await page.evaluate(() =>
    localStorage.getItem("dream-offline-v1"),
  );
  assert.ok(
    cipher && !cipher.includes("Offline timber") && !cipher.includes(pass),
  );
  await page.reload();
  await unlock(pass);
  await page.getByText("Offline timber", { exact: true }).waitFor();
  page.on("dialog", (d) => d.accept());
  await btn("Post expense").click();
  await page.getByText(/Could not confirm/).waitFor();
  await context.unroute("**/*", disconnect);
  await context.setOffline(false);
  await btn("Post expense").click();
  await page.getByText("Expense saved online.").waitFor();
  assert.equal(await page.locator("#drafts button").count(), 0);
  await page.click("#erase");
  assert.equal(
    await page.evaluate(() => localStorage.getItem("dream-offline-v1")),
    null,
  );
  await go("/expenses?q=Offline%20timber");
  await page
    .getByText("Offline timber", { exact: true })
    .first()
    .waitFor({ state: "attached" });
  const results = await page.evaluate(
    async () =>
      await fetch("/api/search?q=Offline%20timber").then((r) => r.json()),
  );
  assert.equal(results.data.length, 1);
  await page.locator('button[aria-label="Open navigation"]').click();
  await btn("Sign out").click();
  await page.waitForURL(base + "/login");
  assert.deepEqual(errors, []);
  assert.deepEqual(overflow, []);
  console.log(
    "PASS: Chrome installability, shortcuts, charts, quick expense, inbox, themes, Malayalam, mobile screens and offline lock, draft and reconnect",
  );
} catch (e) {
  console.log(
    "Chrome failure",
    page.url().split("?")[0],
    errors.slice(0, 3),
    await page
      .locator("body")
      .innerText()
      .then((s) => s.slice(0, 340))
      .catch(() => ""),
  );
  await shot("failure");
  throw e;
} finally {
  await context.close();
}
