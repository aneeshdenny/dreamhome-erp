import nodemailer from "nodemailer";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

type Attachment = { filename: string; content: () => Promise<Buffer> };
export type Message = {
  to: string;
  subject: string;
  text: string;
  attachment?: Attachment;
  variables?: string[];
};

export function readiness() {
  const env = process.env;
  return {
    enabled: env.AUTOMATION_SEND === "1",
    email: !!(env.SMTP_HOST && env.SMTP_FROM),
    whatsapp: !!(
      env.TWILIO_ACCOUNT_SID &&
      env.TWILIO_AUTH_TOKEN &&
      env.TWILIO_WHATSAPP_FROM &&
      env.TWILIO_CONTENT_SID
    ),
  };
}
export async function email({ to, subject, text, attachment }: Message) {
  const env = process.env,
    port = Number(env.SMTP_PORT || 587);
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: env.SMTP_HOST !== "127.0.0.1" && port !== 465,
    auth: env.SMTP_USER
      ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD }
      : undefined,
    connectionTimeout: 12000,
    socketTimeout: 30000,
    greetingTimeout: 12000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  const result = await transport.sendMail({
    to,
    from: env.SMTP_FROM,
    subject,
    text,
    attachments: attachment
      ? [{ filename: attachment.filename, content: await attachment.content() }]
      : [],
  });
  if (!result.accepted.length) throw Error("Rejected");
}

export async function whatsapp({ to, variables }: Message) {
  const {
    TWILIO_ACCOUNT_SID: sid,
    TWILIO_AUTH_TOKEN: token,
    TWILIO_WHATSAPP_FROM: sender,
    TWILIO_CONTENT_SID: template,
  } = process.env;
  if (!sid || !token || !sender || !template || !variables)
    throw Error("WhatsApp not configured");
  const response = await fetch(
    "https://api.twilio.com/2010-04-01/Accounts/" +
      encodeURIComponent(sid) +
      "/Messages.json",
    {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(20000),
      headers: {
        Authorization:
          "Basic " + Buffer.from(sid + ":" + token).toString("base64"),
      },
      body: new URLSearchParams({
        To: "whatsapp:" + to,
        From: "whatsapp:" + sender,
        ContentSid: template,
        ContentVariables: JSON.stringify(
          Object.fromEntries(variables.map((v, i) => [i + 1, v])),
        ),
      }),
    },
  );
  if (!response.ok || !(await response.json()).sid) throw Error("Rejected");
}

// Claim before contacting a provider. Uncertain deliveries require manual review
// instead of automatically re-sending a potentially accepted message.
export async function deliver(
  projectId: string,
  job: string,
  channel: "email" | "whatsapp",
  msg: Message,
) {
  const ready = readiness();
  if (!ready.enabled || !ready[channel]) return;
  // Report generation and provider requests can take time. Recheck consent
  // immediately before queueing so a cleared address is respected.
  const active = await prisma.automationConfig.findUnique({
    where: { projectId },
  });
  const destination = job.startsWith("Report ")
    ? active?.reportEmail
    : channel === "email"
      ? active?.reminderEmail
      : active?.whatsapp;
  if (destination !== msg.to) return;
  const key = { projectId, job, channel };
  let record = await prisma.delivery.findUnique({
    where: { projectId_job_channel: key },
  });
  if (!record) {
    try {
      record = await prisma.delivery.create({
        data: { ...key, destination: msg.to, status: "QUEUED" },
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === "P2002"
      )
        return;
      throw e;
    }
  }
  const claimed = await prisma.delivery.updateMany({
    where: { id: record.id, status: "QUEUED" },
    data: {
      status: "SENDING",
      destination: msg.to,
      attempts: { increment: 1 },
    },
  });
  if (!claimed.count) return;
  let status = "ACCEPTED";
  try {
    await (channel === "email" ? email : whatsapp)(msg);
  } catch {
    status = "FAILED";
  }
  await prisma.delivery.update({
    where: { id: record.id },
    data: {
      status,
      message:
        status === "FAILED" ? "Check the provider before retrying." : null,
    },
  });
}
