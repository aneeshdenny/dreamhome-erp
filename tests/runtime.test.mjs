import { test } from "node:test";
import assert from "node:assert/strict";
import { runtime } from "../scripts/runtime.mjs";

const env = { DATABASE_URL: "postgresql://localhost:5432/dreamhome_test" };
test("local startup binds to loopback and enables the scheduler", () => {
  const result = runtime(env);
  assert.equal(result.url, "http://127.0.0.1:3000/api/health");
  assert.equal(result.jobs, true);
  assert.deepEqual(result.serverArgs, [
    "--hostname",
    "127.0.0.1",
    "--port",
    "3000",
  ]);
});
test("public listeners require an exact HTTPS origin", () => {
  for (const APP_ORIGIN of [
    undefined,
    "http://localhost:3188",
    "http://erp.example.org",
    "https://erp.example.org/",
    "https://erp.example.org/project",
    "https://user:pw@erp.example.org",
  ]) {
    assert.throws(
      () => runtime({ ...env, APP_ORIGIN }, ["-H", "0.0.0.0"]),
      /APP_ORIGIN/,
    );
  }
  const ready = runtime(
    {
      ...env,
      APP_ORIGIN: "https://erp.example.org",
      PORT: "8080",
      RUN_BACKGROUND_JOBS: "0",
    },
    ["-H", "0.0.0.0"],
  );
  assert.equal(ready.url, "http://127.0.0.1:8080/api/health");
  assert.equal(ready.jobs, false);
});
test("invalid database, port, flags and incomplete push configuration fail closed", () => {
  for (const override of [
    { DATABASE_URL: "" },
    { DATABASE_URL: "https://db.example.org/x" },
    { PORT: "abc" },
    { PORT: "-1" },
    { PORT: "65536" },
    { RUN_BACKGROUND_JOBS: "on" },
    { AUTOMATION_SEND: "yes" },
    { DISABLE_WEB_PUSH: "no" },
    { VAPID_PUBLIC_KEY: "partial" },
  ]) {
    assert.throws(() => runtime({ ...env, ...override }));
  }
  assert.throws(
    () => runtime({ DATABASE_URL: "secret-value" }),
    (e) => !e.message.includes("secret-value"),
  );
});
