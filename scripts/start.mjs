import "dotenv/config";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { runtime } from "./runtime.mjs";

let config;
try {
  config = runtime(process.env, process.argv.slice(2));
} catch (err) {
  console.error("Startup failed.", err.message);
  process.exit(1);
}

const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", ...config.serverArgs],
  { stdio: "inherit" },
);
const scheduled = new Map();
const timers = new Set();
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const timer of timers) clearInterval(timer);
  if (server.exitCode === null && !server.signalCode) server.kill("SIGTERM");
  // Let in-flight backups and transactions finish before stopping workers.
  const deadline = setTimeout(() => {
    for (const worker of scheduled.values()) worker.kill("SIGTERM");
    if (server.exitCode === null && !server.signalCode) server.kill("SIGKILL");
  }, 30000);
  deadline.unref();
}
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => stop(0));
server.on("error", () => {
  console.error("Web process failed.");
  stop(1);
});
server.on("exit", (code) => stop(code ?? 1));

function schedule(name, args, interval) {
  const tick = () => {
    if (stopping || scheduled.has(name)) return;
    const worker = spawn(process.execPath, args, { stdio: "inherit" });
    scheduled.set(name, worker);
    worker.on("error", () => console.error(name, "could not start."));
    worker.once("close", (code) => {
      scheduled.delete(name);
      if (code !== 0)
        console.error(name, "failed. Will retry on the next scheduled check.");
    });
  };
  timers.add(setInterval(tick, interval));
  tick();
}

async function start() {
  const deadline = Date.now() + 60000;
  while (!stopping && Date.now() < deadline) {
    await delay(500);
    if (stopping) return;
    let ready = false;
    try {
      const response = await fetch(config.url, {
        signal: AbortSignal.timeout(6000),
        redirect: "error",
      });
      ready = response.ok && (await response.json()).status === "ready";
    } catch {
      /* Next may still be starting. */
    }
    if (ready && !stopping) {
      console.log(
        "DreamHome ready. Scheduled jobs",
        config.jobs ? "enabled." : "disabled.",
      );
      if (config.jobs) {
        schedule("Backup", ["scripts/backup.mjs", "--scheduled"], 3600000);
        schedule(
          "Automation",
          ["--import", "tsx", "scripts/automate.ts"],
          15 * 60000,
        );
      }
      return;
    }
  }
  if (!stopping) {
    console.error(
      "Readiness timed out. Check the database connection and migrations.",
    );
    stop(1);
  }
}
await start();
