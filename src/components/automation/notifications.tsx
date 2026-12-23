import { T } from "@/components/mobile/language";
import { Field, Ledger, Panel } from "@/components/finance";
import { Select } from "@/components/site/controls";
import { prisma } from "@/lib/prisma";
import { formatCurrency as money } from "@/lib/formatters";
import { today, iso } from "@/services/site/common";
import {
  lastPeriod,
  outstanding,
  filename,
} from "@/services/automation/worker";
import { readiness } from "@/services/automation/delivery";
import { sum } from "@/services/finance/money";
import { Action, hint, link, Pager, pageSize } from "./controls";

function timestamp(date: Date) {
  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}
function Consent() {
  return (
    <label className="flex items-start gap-2 text-sm sm:col-span-2">
      <input className="mt-1" name="confirm" type="checkbox" />
      <T text="I confirm that each recipient has opted in to receive this financial information." />
    </label>
  );
}
export async function Notifications({
  projectId,
  page,
  view,
}: {
  projectId: string;
  page: number;
  view: "reminders" | "reports";
}) {
  const config = await prisma.automationConfig.findUnique({
    where: { projectId },
  });
  const reports = view === "reports";
  const date = today(),
    now = new Date();
  const lead = config?.leadDays ?? 3;
  const ready = readiness();
  const status = (configured: boolean) =>
    !configured
      ? "Needs setup"
      : ready.enabled
        ? "Enabled"
        : "Sending disabled";
  const history = await prisma.delivery.findMany({
    where: {
      projectId,
      job: { startsWith: reports ? "Report " : "Reminders " },
    },
    orderBy: { updatedAt: "desc" },
    take: 30,
  });
  const rows = reports
    ? []
    : await outstanding(projectId, new Date(date), lead);
  const period = lastPeriod(
    new Date(date),
    config?.reportFrequency ?? "monthly",
  );
  const currentFile =
    reports && config?.reportFrequency
      ? await prisma.reportFile.findFirst({
          where: { projectId, ...period, format: config.reportFormat },
          select: { id: true },
        })
      : null;
  const count = reports
    ? await prisma.reportFile.count({ where: { projectId } })
    : rows.length;
  const offset = (page - 1) * pageSize;
  const files = reports
    ? await prisma.reportFile.findMany({
        where: { projectId },
        select: {
          id: true,
          periodStart: true,
          periodEnd: true,
          format: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: pageSize,
        skip: offset,
      })
    : [];
  const job = reports ? "Report " + currentFile?.id : "Reminders " + date;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-white p-4 text-sm">
        <span>
          <T text="Last scheduler check ·" />{" "}
          {config?.checkedAt ? (
            timestamp(config.checkedAt)
          ) : (
            <T text="Waiting for first run" />
          )}
        </span>
        <span>
          <T text="Email ·" /> <T text={status(ready.email)} />
        </span>
        {!reports && (
          <span>
            <T text="WhatsApp ·" /> <T text={status(ready.whatsapp)} />
          </span>
        )}
      </div>
      {reports ? (
        <Panel title="Schedule a financial report">
          <p className={hint}>
            <T text="Save the latest complete Monday–Sunday week or calendar month, including all projects. The first file is prepared on the next scheduler check. Leave email blank for local downloads only." />
          </p>
          <Action
            projectId={projectId}
            kind="reports"
            label="Save report schedule"
          >
            <Select
              name="frequency"
              label="Repeat"
              empty="Off"
              value={config?.reportFrequency}
              required={false}
              options={[
                { id: "weekly", name: "Weekly · Mondays" },
                { id: "monthly", name: "Monthly · 1st" },
              ]}
            />
            <Select
              name="format"
              label="File format"
              value={config?.reportFormat ?? "pdf"}
              options={[
                { id: "pdf", name: "PDF" },
                { id: "xlsx", name: "Excel (.xlsx)" },
              ]}
            />
            <Field
              label="Report email (optional)"
              type="email"
              name="reportEmail"
              defaultValue={config?.reportEmail ?? ""}
            />
            <Consent />
          </Action>
        </Panel>
      ) : (
        <Panel title="Daily payment reminders">
          <p className={hint}>
            <T text="After 9 am IST, send one digest per channel when payments are due. Email includes item details. WhatsApp includes the date, count and total. Clear a recipient to stop that channel." />
          </p>
          <Action projectId={projectId} kind="reminders" label="Save reminders">
            <Field
              label="Email"
              type="email"
              name="reminderEmail"
              defaultValue={config?.reminderEmail ?? ""}
            />
            <Field
              label="WhatsApp number"
              type="tel"
              placeholder="+91…"
              name="whatsapp"
              defaultValue={config?.whatsapp ?? ""}
            />
            <Field
              label="Days ahead (0–30)"
              type="number"
              name="leadDays"
              min={0}
              max={30}
              required
              defaultValue={lead}
            />
            <Consent />
          </Action>
        </Panel>
      )}
      {reports ? (
        <Panel title="Report archive">
          <Ledger
            labels={["Period", "Generated (IST)", "File"]}
            rows={files.map((f) => ({
              id: f.id,
              cells: [
                iso(f.periodStart) + " – " + iso(f.periodEnd),
                timestamp(f.createdAt),
                <a
                  key="file"
                  className={link}
                  href={"/api/automation/reports?id=" + f.id}
                  download={filename(f.periodStart, f.periodEnd, f.format)}
                >
                  <T text="Download" /> {f.format.toUpperCase()}
                </a>,
              ],
            }))}
          />
          <Pager url="/automation?view=reports" page={page} count={count} />
        </Panel>
      ) : (
        <Panel
          title={
            "Digest preview · " + rows.length + " items · " + money(sum(rows))
          }
        >
          <p className={hint}>
            <T text="Includes overdue payments and scheduled entries through the next" />{" "}
            {lead} <T text="days." />
          </p>
          <Ledger
            labels={["Due date", "Bill or EMI", "Balance"]}
            rows={rows.slice(offset, offset + pageSize).map((r, i) => ({
              id: String(i),
              cells: [r.due, r.title, money(r.amount)],
            }))}
          />
          <Pager url="/automation?view=reminders" page={page} count={count} />
        </Panel>
      )}
      <Panel title="Recent delivery attempts">
        <p className={hint}>
          <T text="Accepted means the provider accepted the request. Check your provider before retrying a failed or stalled attempt. Only current digests and reports can be retried." />
        </p>
        <Ledger
          labels={[
            "Updated (IST)",
            "Channel",
            "Recipient",
            "Attempts",
            "Status",
            "Action",
          ]}
          rows={history.map((h) => {
            const active = reports
              ? config?.reportEmail
              : h.channel === "email"
                ? config?.reminderEmail
                : config?.whatsapp;
            const retry =
              active &&
              job === h.job &&
              (h.status === "FAILED" ||
                (h.status === "SENDING" && +now - +h.updatedAt > 3600000));
            return {
              id: h.id,
              cells: [
                timestamp(h.updatedAt),
                h.channel,
                h.destination,
                h.attempts,
                h.status,
                retry && (
                  <Action
                    key="retry"
                    projectId={projectId}
                    kind="retry"
                    label="Retry"
                    id={h.id}
                    confirmText={
                      "Queue a retry for " +
                      active +
                      "? Check the provider to avoid a duplicate."
                    }
                  />
                ),
              ],
            };
          })}
        />
      </Panel>
    </>
  );
}
