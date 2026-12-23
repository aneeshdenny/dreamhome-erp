import { T } from "@/components/mobile/language";
import type { ConstructionStage } from "@prisma/client";
import type { ReactNode } from "react";
import Link from "next/link";
import { FinanceForm } from "@/components/finance-form";
import { Field } from "@/components/finance";

export type Site = {
  projectId: string;
  today: string;
  admin: boolean;
  canEdit: boolean;
  stages: ConstructionStage[];
};
export type Filter = {
  date?: string;
  stage?: string;
  page?: string;
  view?: string;
};

export function SiteForm({
  site,
  kind,
  label,
  children,
  id,
  multipart = false,
  endpoint = "/api/site",
  confirmText,
}: {
  site: Site;
  kind: string;
  label: string;
  children: ReactNode;
  id?: string;
  multipart?: boolean;
  endpoint?: string;
  confirmText?: string;
}) {
  if (!site.canEdit) return null;
  return (
    <FinanceForm
      endpoint={endpoint}
      label={label}
      multipart={multipart}
      confirmText={confirmText}
    >
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="projectId" value={site.projectId} />
      {id && <input type="hidden" name="id" value={id} />}
      {children}
    </FinanceForm>
  );
}
export function Action({
  site,
  resource,
  id,
  kind,
}: {
  site: Site;
  resource: string;
  id: string;
  kind: "archive" | "restore" | "award" | "reopen";
}) {
  if (!site.admin) return null;
  const label = {
    archive: "Archive",
    restore: "Restore",
    award: "Award quote",
    reopen: "Reopen quote",
  }[kind];
  return (
    <FinanceForm
      endpoint="/api/site/manage"
      label={label}
      compact
      confirmText={
        kind === "award"
          ? "Award this quotation?"
          : kind === "reopen"
            ? "Reopen this award for comparison?"
            : label + " this " + resource + " record?"
      }
    >
      {Object.entries({ projectId: site.projectId, resource, id, kind }).map(
        ([key, value]) => (
          <input type="hidden" key={key} name={key} value={value} />
        ),
      )}
    </FinanceForm>
  );
}
export function Expand({
  title,
  children,
  open = false,
}: {
  title: string;
  children: ReactNode;
  open?: boolean;
}) {
  return (
    <details open={open} className="rounded-xl border bg-white p-4 text-sm">
      <summary className="cursor-pointer font-semibold text-teal-800">
        <T text={title} />
      </summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}
export function Select({
  label,
  name,
  options,
  value,
  empty,
  required = true,
}: {
  label: string;
  name: string;
  options: { id: string; name: string }[];
  value?: string | null;
  empty?: string;
  required?: boolean;
}) {
  return (
    <label className="grid min-w-0 gap-2 text-sm font-medium">
      <T text={label} />
      <select
        className="min-w-0 truncate rounded-md border bg-white px-2 py-2 font-normal"
        required={required}
        name={name}
        defaultValue={value ?? ""}
      >
        <option value="" disabled={required}>
          <T text={empty ?? "Select…"} />
        </option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {"frequency shift direction status format role"
              .split(" ")
              .includes(name) ? (
              <T text={o.name} />
            ) : (
              o.name
            )}
          </option>
        ))}
      </select>
    </label>
  );
}
export function StageField({
  site,
  value,
  required = false,
}: {
  site: Site;
  value?: string | null;
  required?: boolean;
}) {
  return (
    <Select
      name="stageId"
      label="Construction stage"
      value={value}
      options={site.stages}
      required={required}
      empty={required ? "Choose stage" : "General site"}
    />
  );
}
export function WorkDate({
  site,
  value,
  label = "Date",
}: {
  site: Site;
  value?: string;
  label?: string;
}) {
  return (
    <Field
      label={label}
      name="date"
      type="date"
      required
      max={site.today}
      defaultValue={value ?? site.today}
    />
  );
}
export function Note({
  name,
  label,
  max = 1000,
  value,
  required = false,
}: {
  name: string;
  label: string;
  max?: number;
  value?: string | null;
  required?: boolean;
}) {
  return (
    <label className="grid gap-2 text-sm font-medium sm:col-span-2">
      <T text={label} />
      <textarea
        className="rounded-md border p-3 font-normal"
        name={name}
        maxLength={max}
        required={required}
        rows={3}
        defaultValue={value ?? ""}
      />
    </label>
  );
}
export function Metrics({ items }: { items: Record<string, ReactNode> }) {
  return (
    <dl className="budget-panel grid grid-cols-2 gap-5 rounded-2xl p-5 text-white md:grid-cols-4">
      {Object.entries(items).map(([label, n]) => (
        <div key={label} className="min-w-0">
          <dt className="text-sm text-teal-100">
            <T text={label} />
          </dt>
          <dd className="mt-1 break-words text-xl font-semibold sm:text-2xl">
            {n}
          </dd>
        </div>
      ))}
    </dl>
  );
}
export function Archive({
  site,
  resource,
  rows,
}: {
  site: Site;
  resource: string;
  rows: { id: string; label: string }[];
}) {
  if (!site.admin || !rows.length) return null;
  return (
    <Expand title={"Archived " + resource + " records · " + rows.length}>
      {rows.map((r) => (
        <div
          key={r.id}
          className="flex flex-wrap items-center justify-between gap-2 border-t py-2"
        >
          <p>{r.label}</p>
          <Action site={site} resource={resource} id={r.id} kind="restore" />
        </div>
      ))}
    </Expand>
  );
}
export function FilterForm({
  site,
  filter,
  view,
}: {
  site: Site;
  filter: Filter;
  view: string;
}) {
  return (
    <form className="grid items-end gap-3 rounded-xl border bg-white p-4 sm:grid-cols-3">
      <input type="hidden" name="view" value={view} />
      <Field type="date" label="Day" name="date" defaultValue={filter.date} />
      <Select
        label="Stage"
        name="stage"
        empty="All stages"
        required={false}
        value={filter.stage}
        options={site.stages}
      />
      <div className="flex items-center gap-3 text-sm">
        <button className="rounded-lg bg-teal-800 px-4 py-2 text-white">
          <T text="Filter" />
        </button>
        <Link className="underline" href={"/construction?view=" + view}>
          <T text="Reset" />
        </Link>
      </div>
    </form>
  );
}
