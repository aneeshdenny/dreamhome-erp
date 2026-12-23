import "dotenv/config";
import { appendFileSync } from "node:fs";
import webpush from "web-push";

if (process.env.VAPID_PUBLIC_KEY || process.env.VAPID_PRIVATE_KEY) {
  console.error("VAPID keys already configured. Existing keys were preserved.");
  process.exitCode = 1;
} else {
  const pair = webpush.generateVAPIDKeys();
  const subject = process.env.VAPID_SUBJECT
    ? ""
    : "VAPID_SUBJECT=https://github.com/aneeshdenny/dreamhome-erp\n";
  appendFileSync(
    ".env",
    "\n" +
      subject +
      "VAPID_PUBLIC_KEY=" +
      pair.publicKey +
      "\nVAPID_PRIVATE_KEY=" +
      pair.privateKey +
      "\n",
    { mode: 0o600 },
  );
  console.log(
    "Web Push keys saved to the local .env. Restart the app to use them.",
  );
}
