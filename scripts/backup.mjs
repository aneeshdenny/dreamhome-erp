import "dotenv/config";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  realpathSync,
  lstatSync,
  readdirSync,
  renameSync,
  statSync,
  unlinkSync,
  rmSync,
} from "node:fs";
import { resolve, join, sep } from "node:path";
import { createHash, randomUUID } from "node:crypto";
process.umask(0o077);
const url = new URL(process.env.DATABASE_URL);
const root = resolve(process.env.BACKUP_DIR || ".backups");
const webRoot = realpathSync("public");
function checkPrivate(directory) {
  for (const publicPath of [resolve("public"), webRoot]) {
    if ((directory + sep).startsWith(publicPath + sep))
      throw Error("Choose private backup storage");
  }
}
checkPrivate(root);
mkdirSync(root, { recursive: true, mode: 0o700 });
const privateRoot = realpathSync(root);
checkPrivate(privateRoot);
const database = decodeURIComponent(url.pathname.slice(1));
const scope = createHash("sha256")
  .update(url.host + "/" + database)
  .digest("hex")
  .slice(0, 16);
const dir = join(privateRoot, scope);
mkdirSync(dir, { recursive: true, mode: 0o700 });
if (!lstatSync(dir).isDirectory() || realpathSync(dir) !== dir)
  throw Error("Backup folder must be a private directory");
const files = readdirSync(dir, { withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => entry.name)
  .filter((f) => /^dreamhome-\d{13}\.dump$/.test(f))
  .sort()
  .reverse();
if (
  process.argv.includes("--scheduled") &&
  files.length &&
  Date.now() - statSync(join(dir, files[0])).mtimeMs < 86400000
)
  process.exit(0);
const temp = join(dir, randomUUID() + ".tmp");
const output = join(dir, "dreamhome-" + Date.now() + ".dump");
const env = {
  ...process.env,
  PGUSER: decodeURIComponent(url.username),
  PGPASSWORD: decodeURIComponent(url.password),
  PGDATABASE: database,
  PGHOST: url.hostname,
  PGPORT: url.port || "5432",
  PGCONNECT_TIMEOUT: "15",
};
if (url.searchParams.has("sslmode"))
  env.PGSSLMODE = url.searchParams.get("sslmode");
try {
  execFileSync("pg_dump", ["-w", "-Fc", "-f", temp], { env, stdio: "inherit" });
  execFileSync("pg_restore", ["--list", temp], {
    stdio: ["ignore", "ignore", "inherit"],
  });
  renameSync(temp, output);
  console.log("Backup saved", output);
  for (const file of files.slice(13)) unlinkSync(join(dir, file));
} finally {
  rmSync(temp, { force: true });
}
