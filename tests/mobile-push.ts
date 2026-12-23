import assert from "node:assert/strict";
import webpush from "web-push";
import { prisma } from "../src/lib/prisma";
import { sendDigest } from "../src/services/push";
import { today } from "../src/services/site/common";
import { plusDays } from "../src/services/automation/recurring";

async function main() {
  assert.equal(new URL(process.env.DATABASE_URL!).host, "127.0.0.1:59191");
  const date = today();
  const at = (hour: string) => new Date(date + "T" + hour + ":00+05:30");
  const device = await prisma.pushDevice.findFirstOrThrow();
  const delivered: string[] = [];
  const mock: typeof webpush.sendNotification = async (
    subscription,
    payload,
    options,
  ) => {
    const message = webpush.generateRequestDetails(
      subscription,
      String(payload),
      options,
    );
    assert.equal(message.endpoint, device.endpoint);
    assert.ok(message.headers.Authorization);
    assert.ok(message.body?.length);
    delivered.push(String(payload));
    return { statusCode: 201, body: "", headers: {} };
  };
  assert.equal(await sendDigest(at("08:59"), mock), 0);
  await Promise.all([
    sendDigest(at("09:00"), mock),
    sendDigest(at("09:00"), mock),
  ]);
  await sendDigest(at("09:30"), mock);
  assert.deepEqual(delivered, [JSON.stringify({ language: "en" })]);
  assert.equal((await prisma.pushDevice.findFirstOrThrow()).status, "ACCEPTED");
  await sendDigest(plusDays(at("09:00"), 1), async () => {
    throw new webpush.WebPushError("expired", 410, {}, "", device.endpoint);
  });
  assert.equal(await prisma.pushDevice.count(), 0);
  console.log(
    "PASS: Web Push request generation, daily deduplication, lock-screen privacy and expired subscription cleanup with mock transport",
  );
}
main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
