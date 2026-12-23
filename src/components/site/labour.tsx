import { T } from "@/components/mobile/language";
import { prisma } from "@/lib/prisma";
import type { Worker } from "@prisma/client";
import { Field, Panel, Ledger } from "@/components/finance";
import { PaymentFields, PaymentLabel } from "@/components/payment-fields";
import { formatCurrency as money } from "@/lib/formatters";
import { D } from "@/services/finance/money";
import { earnings, payroll } from "@/services/site/balances";
import { iso } from "@/services/site/common";
import {
  Action,
  Archive,
  Expand,
  Metrics,
  Select,
  SiteForm,
  StageField,
  WorkDate,
  type Site,
} from "./controls";

const shifts = { FULL: "Full day", HALF: "Half day", ABSENT: "Absent" };
function WorkerForm({ site, row }: { site: Site; row?: Worker }) {
  return (
    <SiteForm
      site={site}
      kind="worker"
      id={row?.id}
      label={row ? "Update worker" : "Add worker"}
    >
      <Field
        name="name"
        label="Worker name"
        required
        maxLength={120}
        defaultValue={row?.name}
      />
      <Field
        name="trade"
        label="Trade"
        required
        maxLength={80}
        defaultValue={row?.trade}
      />
      <Field
        name="dailyRate"
        label="Daily rate (₹)"
        type="number"
        min=".01"
        step=".01"
        required
        defaultValue={row?.dailyRate.toString()}
      />
      {row && (
        <Select
          label="Status"
          name="status"
          options={[
            { id: "active", name: "Active" },
            { id: "inactive", name: "Inactive" },
          ]}
          value={row.active ? "active" : "inactive"}
        />
      )}
    </SiteForm>
  );
}
export async function Labour({ site }: { site: Site }) {
  const where = site.admin ? {} : { archivedAt: null };
  const workers = await prisma.worker.findMany({
    where: { projectId: site.projectId },
    orderBy: { name: "asc" },
    include: {
      attendance: { where, include: { stage: { select: { name: true } } } },
      wages: { where },
    },
  });
  const balances = workers.map((w) => ({
    ...w,
    ...payroll(
      w.attendance.filter((a) => !a.archivedAt),
      w.wages.filter((p) => !p.archivedAt),
    ),
  }));
  const name = (w: Worker) =>
    w.name +
    " · " +
    w.trade +
    (workers.some((o) => o.name === w.name && o.id !== w.id)
      ? " · " + w.id.slice(-6)
      : "");
  const attendance = workers
    .flatMap((w) => w.attendance.map((a) => ({ ...a, person: name(w) })))
    .sort((a, b) => +b.date - +a.date);
  const payments = workers
    .flatMap((w) => w.wages.map((p) => ({ ...p, person: name(w) })))
    .sort((a, b) => +b.date - +a.date || +b.createdAt - +a.createdAt);
  const active = balances.filter((w) => w.active);
  const unpaid = balances.filter((w) => w.due.gt(0));
  const sum = (key: "earned" | "paid" | "due") =>
    balances.reduce((s, w) => s.plus(w[key]), new D(0));
  const action = (resource: string, id: string) =>
    site.admin
      ? [
          <Action
            key="action"
            site={site}
            resource={resource}
            id={id}
            kind="archive"
          />,
        ]
      : [];
  const labels = site.admin ? ["Action"] : [];
  return (
    <>
      <Metrics
        items={{
          "Present today": attendance.filter(
            (a) =>
              !a.archivedAt &&
              iso(a.date) === site.today &&
              a.shift !== "ABSENT",
          ).length,
          Earned: money(sum("earned")),
          Paid: money(sum("paid")),
          "Wages due": money(sum("due")),
        }}
      />
      {site.canEdit && (
        <div className="space-y-3">
          <Expand title="Register a worker" open={!workers.length}>
            <WorkerForm site={site} />
          </Expand>
          {!!active.length && (
            <Expand title="Mark attendance">
              <SiteForm kind="attendance" site={site} label="Save attendance">
                <Select
                  label="Worker"
                  name="workerId"
                  options={active.map((w) => ({
                    id: w.id,
                    name: name(w) + " · " + money(w.dailyRate),
                  }))}
                />
                <WorkDate site={site} />
                <Select
                  name="shift"
                  label="Shift"
                  options={Object.entries(shifts).map(([id, name]) => ({
                    id,
                    name,
                  }))}
                  value="FULL"
                />
                <StageField site={site} />
                <Field
                  name="extra"
                  type="number"
                  min="0"
                  step=".01"
                  label="Overtime pay (₹)"
                  defaultValue="0"
                />
              </SiteForm>
            </Expand>
          )}
          {!!unpaid.length && (
            <Expand title="Record wage payment">
              <SiteForm
                kind="wage"
                site={site}
                label="Record payment"
                confirmText="Record wages already paid outside DreamHome?"
              >
                <Select
                  name="workerId"
                  label="Worker and balance"
                  options={unpaid.map((w) => ({
                    id: w.id,
                    name: name(w) + " · " + money(w.due),
                  }))}
                />
                <WorkDate site={site} label="Payment date" />
                <Field
                  label="Paid amount (₹)"
                  name="amount"
                  type="number"
                  step=".01"
                  min=".01"
                  required
                />
                <PaymentFields />
              </SiteForm>
            </Expand>
          )}
        </div>
      )}
      <Panel title="Worker balances">
        <p>
          <T text="Each shift uses the daily rate at entry. A half day earns half that rate plus any overtime pay. Payments here track wages already paid. Record the construction expense separately." />
        </p>
        <Ledger
          labels={["Worker", "Status", "Daily rate", "Earned", "Paid", "Due"]}
          rows={balances.map((w) => ({
            id: w.id,
            cells: [
              name(w),
              w.active ? "Active" : "Inactive",
              money(w.dailyRate),
              money(w.earned),
              money(w.paid),
              money(w.due),
            ],
          }))}
        />
        {site.canEdit && workers.length > 0 && (
          <Expand title="Edit workers and rates">
            {workers.map((w) => (
              <div key={w.id} className="border-t py-3">
                <WorkerForm
                  site={site}
                  row={w}
                  key={w.name + w.trade + w.active + w.dailyRate}
                />
              </div>
            ))}
          </Expand>
        )}
      </Panel>
      <Panel title="Attendance history">
        <Ledger
          labels={[
            "Date",
            "Worker",
            "Stage",
            "Shift",
            "Rate",
            "Overtime",
            "Earned",
            ...labels,
          ]}
          rows={attendance
            .filter((a) => !a.archivedAt)
            .map((a) => ({
              id: a.id,
              cells: [
                iso(a.date),
                a.person,
                a.stage?.name ?? "General site",
                shifts[a.shift],
                money(a.dailyRate),
                money(a.extra),
                money(earnings(a)),
                ...action("attendance", a.id),
              ],
            }))}
        />
      </Panel>
      <Panel title="Wage payments">
        <Ledger
          labels={["Date", "Worker", "Method", "Paid", ...labels]}
          rows={payments
            .filter((p) => !p.archivedAt)
            .map((p) => ({
              id: p.id,
              cells: [
                iso(p.date),
                p.person,
                <PaymentLabel key="method" payment={p} />,
                money(p.amount),
                ...action("wage", p.id),
              ],
            }))}
        />
      </Panel>
      <Archive
        site={site}
        resource="attendance"
        rows={attendance
          .filter((a) => a.archivedAt)
          .map((a) => ({
            id: a.id,
            label: [
              a.person,
              iso(a.date),
              shifts[a.shift],
              money(earnings(a)),
            ].join(" · "),
          }))}
      />
      <Archive
        site={site}
        resource="wage"
        rows={payments
          .filter((p) => p.archivedAt)
          .map((p) => ({
            id: p.id,
            label: [p.person, iso(p.date), money(p.amount)].join(" · "),
          }))}
      />
    </>
  );
}
