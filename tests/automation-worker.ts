import assert from "node:assert/strict";
import { createServer } from "node:net";
import { once } from "node:events";
import { prisma } from "../src/lib/prisma";
import { automate, lastPeriod } from "../src/services/automation/worker";
import { day } from "../src/services/finance/report";
import { iso } from "../src/services/site/common";
import { plusDays } from "../src/services/automation/recurring";

async function check() {
  assert.equal(new URL(process.env.DATABASE_URL!).host, "127.0.0.1:59191");
  const date = day(new Date()),
    today = new Date(date);
  const previous = lastPeriod(new Date("2024-03-01"), "monthly");
  assert.equal(iso(previous.periodEnd), "2024-02-29");
  assert.equal(
    iso(lastPeriod(new Date("2025-01-01"), "weekly").periodStart),
    "2024-12-23",
  );
  const messages: string[] = [];
  const smtp = createServer((socket) => {
    socket.write("220 localhost ESMTP\r\n");
    let buffer = "",
      inMessage = false,
      body = "";
    socket.on("data", (chunk) => {
      buffer += chunk;
      while (buffer.includes("\r\n")) {
        const i = buffer.indexOf("\r\n"),
          line = buffer.slice(0, i);
        buffer = buffer.slice(i + 2);
        if (inMessage) {
          if (line !== ".") {
            body += line + "\n";
            continue;
          }
          messages.push(body);
          inMessage = false;
          socket.write("250 accepted\r\n");
        } else if (line === "DATA") {
          inMessage = true;
          socket.write("354 send\r\n");
        } else if (line === "QUIT") socket.end("221 bye\r\n");
        else socket.write("250 localhost\r\n");
      }
    });
  });
  smtp.listen(0, "127.0.0.1");
  await once(smtp, "listening");
  const address = smtp.address();
  assert.ok(address && typeof address === "object");
  const requests: { url: string; body: URLSearchParams }[] = [];
  let fail = false;
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), body: options?.body as URLSearchParams });
    return fail
      ? new Response(null, { status: 503 })
      : Response.json({ sid: "SMtest" });
  };
  delete process.env.SMTP_USER;
  delete process.env.SMTP_PASSWORD;
  Object.assign(process.env, {
    AUTOMATION_SEND: "0",
    SMTP_HOST: "127.0.0.1",
    SMTP_PORT: String(address.port),
    SMTP_FROM: "erp@example.test",
    TWILIO_ACCOUNT_SID: "ACfake",
    TWILIO_AUTH_TOKEN: "test",
    TWILIO_WHATSAPP_FROM: "+12025550100",
    TWILIO_CONTENT_SID: "HXtest",
  });
  try {
    const projectId = "home";
    await prisma.recurringRule.create({
      data: {
        projectId,
        title: "Weekly test",
        weekly: true,
        starts: plusDays(today, -7),
        nextDate: plusDays(today, -7),
        amount: "55",
      },
    });
    const at = (time: string) => new Date(date + "T" + time + ":00+05:30");
    const pair = await Promise.all([
      automate(at("08:00")),
      automate(at("08:00")),
    ]);
    const result = pair.find((r) => r?.created === 2);
    assert.equal(result?.created, 2);
    assert.equal(await prisma.delivery.count(), 0);
    assert.equal(messages.length, 0);
    assert.equal(requests.length, 0);
    const pdf = await prisma.reportFile.findFirstOrThrow();
    assert.equal(Buffer.from(pdf.content).subarray(0, 5).toString(), "%PDF-");
    process.env.AUTOMATION_SEND = "1";
    await automate(at("08:59"));
    assert.equal(messages.length, 1);
    assert.match(messages[0], /To: report@example\.test/i);
    assert.match(messages[0], /Content-Disposition: attachment/i);
    assert.equal(requests.length, 0);
    await Promise.all([automate(at("09:00")), automate(at("09:00"))]);
    await automate(at("15:00"));
    assert.equal(messages.length, 2);
    assert.match(messages[1], /To: digest@example\.test/i);
    assert.equal(requests.length, 1);
    const { url, body } = requests[0];
    assert.equal(
      url,
      "https://api.twilio.com/2010-04-01/Accounts/ACfake/Messages.json",
    );
    assert.equal(body.get("To"), "whatsapp:+12025550111");
    assert.equal(body.get("From"), "whatsapp:+12025550100");
    assert.equal(body.get("ContentSid"), "HXtest");
    const vars = JSON.parse(body.get("ContentVariables")!);
    assert.equal(vars["1"], iso(plusDays(today, 5)));
    assert.ok(Number(vars["2"]) >= 5 && vars["3"].includes("₹"));
    assert.equal(
      await prisma.delivery.count({ where: { status: "ACCEPTED" } }),
      3,
    );
    assert.equal(await prisma.reportFile.count(), 1);
    assert.equal(
      await prisma.expense.count({ where: { title: "Weekly test" } }),
      2,
    );
    await prisma.automationConfig.update({
      where: { projectId },
      data: {
        reportFormat: "xlsx",
        reportFrequency: "weekly",
        reportEmail: null,
        reminderEmail: null,
      },
    });
    await automate(at("15:15"));
    const xlsx = await prisma.reportFile.findFirstOrThrow({
      where: { format: "xlsx" },
    });
    assert.equal(Buffer.from(xlsx.content).subarray(0, 2).toString(), "PK");
    assert.equal(xlsx.periodEnd.getUTCDay(), 0);
    assert.equal(messages.length, 2);
    fail = true;
    const tomorrow = plusDays(at("09:00"), 1);
    await automate(tomorrow);
    await automate(tomorrow);
    assert.equal(requests.length, 2);
    assert.equal(
      await prisma.delivery.count({ where: { status: "FAILED", attempts: 1 } }),
      1,
    );
    console.log(
      "PASS: disabled outbound guard, local SMTP, mocked WhatsApp, IST cutoffs, overlap, failure suppression, monthly PDF and weekly XLSX",
    );
  } finally {
    globalThis.fetch = original;
    smtp.close();
  }
}
check()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
