import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { automate } from "../src/services/automation/worker";

automate()
  .then((result) =>
    console.log("Automation completed", result?.created ?? 0, "new entries"),
  )
  .catch((e) => {
    console.error("Automation failed", e instanceof Error ? e.name : "unknown");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
