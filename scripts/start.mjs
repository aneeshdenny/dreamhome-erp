import { spawn } from "node:child_process";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", ...process.argv.slice(2)],
  { stdio: "inherit" },
);
let running = false;
function schedule() {
  if (running) return;
  running = true;
  const child = spawn(process.execPath, ["scripts/backup.mjs", "--scheduled"], {
    stdio: "inherit",
  });
  child.on("exit", (code) => {
    running = false;
    if (code !== 0) console.error("Backup failed. Retrying in one hour.");
  });
}
schedule();
const timer = setInterval(schedule, 3600000);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => server.kill(signal));
server.on("exit", (code) => {
  clearInterval(timer);
  process.exitCode = code ?? 1;
});
