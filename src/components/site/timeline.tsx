import { T } from "@/components/mobile/language";
import type { ConstructionStage, Vendor } from "@prisma/client";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { statuses } from "@/lib/tracking";
import { formatCurrency as money } from "@/lib/formatters";
import { sum, type Money } from "@/services/finance/money";
import { day } from "@/services/finance/report";
import { iso } from "@/services/site/common";
import { Field, Panel } from "@/components/finance";
import { Expand, Metrics, SiteForm, type Site } from "./controls";

function StageForm({ site, row }: { site: Site; row?: ConstructionStage }) {
  return (
    <SiteForm
      site={site}
      endpoint="/api/construction"
      kind="stage"
      id={row?.id}
      label={row ? "Save stage" : "Add stage"}
    >
      <Field
        name="name"
        label="Stage name"
        required
        maxLength={120}
        defaultValue={row?.name}
      />
      <Field
        name="budget"
        label="Stage budget (₹)"
        type="number"
        step=".01"
        min="0"
        defaultValue={row?.budget?.toString()}
      />
      <Field
        name="startDate"
        type="date"
        label="Planned start"
        defaultValue={row?.startDate ? iso(row.startDate) : ""}
      />
      <Field
        name="endDate"
        type="date"
        label="Planned finish"
        defaultValue={row?.endDate ? iso(row.endDate) : ""}
      />
      <Field
        name="progress"
        type="number"
        label="Completion (%)"
        min="0"
        max="100"
        step="1"
        required={row?.progress !== null}
        defaultValue={row ? (row.progress ?? "") : 0}
      />
      <input type="hidden" name="status" value={row?.status ?? "PLANNED"} />
      <p className="self-end text-xs leading-5 text-slate-600">
        <T text="Leave both dates blank for unscheduled work. Completion sets the status automatically. Zero means planned and 100% means complete." />
      </p>
    </SiteForm>
  );
}
function VendorForm({ site, row }: { site: Site; row?: Vendor }) {
  return (
    <SiteForm
      site={site}
      endpoint="/api/construction"
      kind="vendor"
      id={row?.id}
      label={row ? "Save vendor" : "Add vendor"}
    >
      <Field
        name="name"
        label="Name"
        defaultValue={row?.name}
        maxLength={120}
        required
      />
      <label className="grid gap-2 text-sm font-medium">
        <T text="Role" />
        <select
          className="rounded-md border p-2"
          name="role"
          defaultValue={row?.contractor ? "contractor" : "vendor"}
        >
          <option value="vendor">
            <T text="Vendor" />
          </option>
          <option value="contractor">
            <T text="Contractor" />
          </option>
        </select>
      </label>
      <Field
        name="trade"
        label="Trade or service"
        maxLength={100}
        defaultValue={row?.trade ?? ""}
      />
      <Field
        name="phone"
        type="tel"
        label="Phone"
        maxLength={40}
        defaultValue={row?.phone ?? ""}
      />
    </SiteForm>
  );
}
const activeBills = {
  where: { deletedAt: null },
  select: { amount: true, paidAmount: true },
};
type Costs = { amount: Money; paidAmount: Money }[];
function CostsLink({ expenses, query }: { expenses: Costs; query: string }) {
  const billed = sum(expenses),
    paid = sum(expenses.map((e) => ({ amount: e.paidAmount })));
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <p>
        <T text="Total" /> {money(billed)} <T text="· Paid" /> {money(paid)}{" "}
        <T text="· Due" /> {money(billed.minus(paid))}
      </p>
      <Link className="text-teal-800 underline" href={"/expenses?" + query}>
        <T text="View expenses (" />
        {expenses.length})
      </Link>
    </div>
  );
}
export async function Directory({ site }: { site: Site }) {
  const vendors = await prisma.vendor.findMany({
    where: { projectId: site.projectId },
    orderBy: { name: "asc" },
    include: { expenses: activeBills },
  });
  return (
    <>
      {site.canEdit && (
        <Expand title="Add a vendor or contractor" open={!vendors.length}>
          <VendorForm site={site} />
        </Expand>
      )}
      <Panel title={"Vendors & contractors · " + vendors.length}>
        <p>
          <T text="Choose the contractor role to compare quotations. Assign a vendor in" />{" "}
          <Link className="text-teal-800 underline" href="/expenses">
            <T text="Expenses" />
          </Link>{" "}
          <T text="to track billed work." />
        </p>
        {vendors.map((v) => (
          <article
            id={"vendor-" + v.id}
            key={v.id}
            className="space-y-3 border-t pt-4"
          >
            <h3 className="font-semibold">{v.name}</h3>
            <p>
              {[v.contractor ? "Contractor" : "Vendor", v.trade, v.phone]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <CostsLink expenses={v.expenses} query={"vendor=" + v.id} />
            {site.canEdit && (
              <Expand title="Edit vendor">
                <VendorForm key={JSON.stringify(v)} site={site} row={v} />
              </Expand>
            )}
          </article>
        ))}
      </Panel>
    </>
  );
}
type Scheduled = ConstructionStage & { startDate: Date; endDate: Date };
const ms = 86400000;
function Gantt({ rows, today }: { rows: Scheduled[]; today: string }) {
  if (!rows.length)
    return (
      <p className="rounded-lg bg-slate-50 p-5">
        <T text="Add planned start and finish dates to show stage bars here." />
      </p>
    );
  const first = Math.min(...rows.map((r) => +r.startDate));
  const last = Math.max(...rows.map((r) => +r.endDate));
  const days = (last - first) / ms + 1;
  const position = (d: number) => ((d - first) / ms / days) * 100 + "%";
  const now = Date.parse(today);
  const ticks = Math.min(6, days);
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[640px]">
        <div className="ml-44 flex justify-between border-b pb-2 text-xs text-slate-600">
          {Array.from({ length: ticks }, (_, i) => {
            const d = new Date(
              first +
                Math.round(((days - 1) * i) / Math.max(1, ticks - 1)) * ms,
            );
            return <span key={i}>{iso(d)}</span>;
          })}
        </div>
        {rows.map((stage) => {
          const late = +stage.endDate < now && stage.status !== "COMPLETED";
          return (
            <div
              key={stage.id}
              className="grid grid-cols-[11rem_1fr] items-center border-b"
            >
              <a
                href={"#stage-" + stage.id}
                className="flex items-center justify-between gap-2 pr-3 text-sm font-medium hover:underline"
                title={stage.name}
              >
                <span className="truncate">{stage.name}</span>
                <span
                  className={
                    late ? "text-xs text-rose-700" : "text-xs text-slate-600"
                  }
                >
                  {stage.progress === null ? "—" : stage.progress + "%"}
                </span>
              </a>
              <div className="relative h-12 bg-slate-50">
                <div
                  className={
                    "absolute top-3 h-6 min-w-1 overflow-hidden rounded-md " +
                    (late ? "bg-rose-100" : "bg-teal-100")
                  }
                  style={{
                    left: position(+stage.startDate),
                    width:
                      (((+stage.endDate - +stage.startDate) / ms + 1) / days) *
                        100 +
                      "%",
                  }}
                  title={iso(stage.startDate) + " – " + iso(stage.endDate)}
                >
                  <div
                    className={
                      "h-full " + (late ? "bg-rose-600" : "bg-teal-700")
                    }
                    style={{ width: (stage.progress ?? 0) + "%" }}
                  />
                </div>
                {now >= first && now <= last && (
                  <div
                    className="absolute inset-y-0 border-l-2 border-amber-500"
                    title="Today"
                    style={{ left: position(now + ms / 2) }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export async function Timeline({ site }: { site: Site }) {
  const ids = site.stages.map((s) => s.id);
  const [bills, changes] = await prisma.$transaction([
    prisma.expense.findMany({
      where: {
        stageId: { in: ids },
        deletedAt: null,
        projectId: site.projectId,
      },
      select: { stageId: true, amount: true, paidAmount: true },
    }),
    prisma.stageUpdate.findMany({
      where: { stageId: { in: ids } },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const all = site.stages;
  const timed = all.filter((s): s is Scheduled => !!s.startDate && !!s.endDate);
  const late = (s: ConstructionStage) =>
    s.endDate && iso(s.endDate) < site.today && s.status !== "COMPLETED";
  const average =
    all.length && all.every((s) => s.progress !== null)
      ? Math.round(
          all.reduce((n, s) => n + (s.progress ?? 0), 0) / all.length,
        ) + "%"
      : "—";
  return (
    <>
      <Metrics
        items={{
          "Average completion": average,
          "Stages finished":
            all.filter((s) => s.status === "COMPLETED").length +
            " / " +
            all.length,
          Overdue: all.filter(late).length,
          Unscheduled: all.length - timed.length,
        }}
      />
      {site.canEdit && (
        <Expand title="Add a construction stage" open={!all.length}>
          <StageForm site={site} />
        </Expand>
      )}
      <Panel title="Construction timeline">
        <Gantt rows={timed} today={site.today} />
        <p className="text-xs text-slate-600">
          <T text="Light bars show the planned dates. Dark fill shows progress. Red marks overdue stages and the gold line marks today within the schedule. The average gives each stage equal weight once all percentages are known." />
        </p>
      </Panel>
      {all.map((s) => {
        const expenses = bills.filter((e) => e.stageId === s.id);
        const total = sum(expenses);
        const updates = changes.filter((u) => u.stageId === s.id);
        return (
          <article
            key={s.id}
            id={"stage-" + s.id}
            className="space-y-3 rounded-xl border bg-white p-5 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">{s.name}</h2>
              <span
                className={
                  late(s)
                    ? "font-semibold text-rose-700"
                    : "font-semibold text-teal-800"
                }
              >
                <T text={statuses[s.status]} /> ·{" "}
                {s.progress === null ? (
                  <T text="Progress unknown" />
                ) : (
                  s.progress + "%"
                )}
                {late(s) ? <T text=" · Overdue" /> : ""}
              </span>
            </div>
            <progress
              aria-label={s.name + " completion"}
              value={s.progress ?? undefined}
              max="100"
              className="h-2 w-full accent-teal-700"
            />
            <p>
              {s.startDate && s.endDate ? (
                iso(s.startDate) + " – " + iso(s.endDate)
              ) : (
                <T text="Unscheduled" />
              )}
              {s.budget && (
                <>
                  {" "}
                  · <T text="Budget" /> {money(s.budget)} ·{" "}
                  {money(s.budget.minus(total).abs())}{" "}
                  <T text={total.gt(s.budget) ? "over budget" : "remaining"} />
                </>
              )}
            </p>
            <CostsLink expenses={expenses} query={"stage=" + s.id} />
            <div className="flex flex-wrap gap-5 text-teal-800 underline">
              <Link href={"/construction?view=log&stage=" + s.id}>
                <T text="Daily log" />
              </Link>
              <Link href={"/construction?view=photos&stage=" + s.id}>
                <T text="Progress photos" />
              </Link>
            </div>
            {site.canEdit && (
              <Expand title="Edit stage and progress">
                <StageForm key={JSON.stringify(s)} site={site} row={s} />
              </Expand>
            )}
            {updates.length > 0 && (
              <details>
                <summary className="cursor-pointer">
                  <T text="Progress history (" />
                  {updates.length})
                </summary>
                {updates.map((u) => (
                  <p className="mt-2 text-slate-600" key={u.id}>
                    {day(u.createdAt)} · <T text={statuses[u.status]} />{" "}
                    {u.progress === null ? "" : u.progress + "%"} · {u.author}
                  </p>
                ))}
              </details>
            )}
          </article>
        );
      })}
    </>
  );
}
