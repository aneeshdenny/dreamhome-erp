import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { automate } from "../src/services/automation/worker";
import { sendDigest } from "../src/services/push";

async function run() {
  try {
    const result = await automate();
    console.log("Automation completed", result?.created ?? 0, "new entries");
  } finally {
    if (process.env.DISABLE_WEB_PUSH !== "1") await sendDigest();
  }
}
run()
  .catch((e) => {
    console.error("Automation failed", e instanceof Error ? e.name : "unknown");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
