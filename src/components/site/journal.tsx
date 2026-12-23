import { T } from "@/components/mobile/language";
import Link from "next/link";
import Image from "next/image";
import type { SiteLog } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { Field, Panel } from "@/components/finance";
import { iso } from "@/services/site/common";
import { periodOf } from "@/services/finance/report";
import {
  Action,
  Archive,
  Expand,
  FilterForm,
  Note,
  SiteForm,
  StageField,
  WorkDate,
  type Filter,
  type Site,
} from "./controls";

function LogForm({
  site,
  row,
  filter,
}: {
  site: Site;
  row?: SiteLog;
  filter: Filter;
}) {
  return (
    <SiteForm
      site={site}
      kind="log"
      label={row ? "Save changes" : "Save activity"}
      id={row?.id}
    >
      <WorkDate site={site} value={row ? iso(row.date) : filter.date} />
      <StageField site={site} value={row ? row.stageId : filter.stage} />
      <Field
        name="weather"
        label="Weather"
        maxLength={80}
        defaultValue={row?.weather ?? ""}
      />
      <Note
        name="activity"
        label="Work completed"
        max={3000}
        required
        value={row?.activity}
      />
      <Note
        name="blockers"
        label="Delays and next steps"
        value={row?.blockers}
      />
    </SiteForm>
  );
}
export async function Journal({
  site,
  view,
  filter,
}: {
  site: Site;
  view: "log" | "photos";
  filter: Filter;
}) {
  const photos = view === "photos";
  const resource = photos ? "photo" : "log";
  const page = Math.max(
    1,
    Math.min(100000, Math.floor(Number(filter.page) || 1)),
  );
  const date =
    typeof filter.date === "string" && periodOf({ from: filter.date })
      ? filter.date
      : "";
  const stage = site.stages.find((s) => s.id === filter.stage)?.id ?? "";
  const where = {
    projectId: site.projectId,
    date: date ? new Date(date) : undefined,
    stageId: stage || undefined,
  };
  const args = {
    where: { ...where, archivedAt: null },
    orderBy: [
      { date: "desc" as const },
      { createdAt: "desc" as const },
      { id: "asc" as const },
    ],
    skip: (page - 1) * 12,
    take: 13,
  };
  const info = {
    id: true,
    date: true,
    author: true,
    stage: { select: { name: true } },
  };
  const entries = photos
    ? await prisma.sitePhoto.findMany({
        ...args,
        select: { ...info, caption: true },
      })
    : await prisma.siteLog.findMany({
        ...args,
        include: { stage: info.stage },
      });
  const archivedWhere = { ...where, archivedAt: { not: null } };
  const archived = site.admin
    ? photos
      ? await prisma.sitePhoto.findMany({
          where: archivedWhere,
          select: { id: true, date: true, caption: true },
        })
      : await prisma.siteLog.findMany({
          where: archivedWhere,
          select: { id: true, date: true, activity: true },
        })
    : [];
  const url = (n: number) =>
    "/construction?" +
    new URLSearchParams({ view, stage, date, page: String(n) });
  const values = { stage, date: date || site.today };
  return (
    <>
      {site.canEdit && (
        <Expand
          title={photos ? "Upload a progress photo" : "Add daily activity"}
          open={!entries.length && !stage && !date}
        >
          {photos ? (
            <SiteForm
              site={site}
              kind="photo"
              endpoint="/api/site/photos"
              multipart
              label="Upload photo"
            >
              <WorkDate site={site} value={values.date} label="Photo date" />
              <StageField site={site} value={stage} />
              <Field label="Caption" name="caption" maxLength={200} required />
              <Field
                label="Photo · JPEG, PNG or WebP up to 8 MiB"
                name="photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                required
              />
              <p className="text-xs text-slate-600 sm:col-span-2">
                <T text="Photos are stored as JPEGs up to 2,560 pixels on the longest side. Location metadata is removed." />
              </p>
            </SiteForm>
          ) : (
            <LogForm site={site} filter={values} />
          )}
        </Expand>
      )}
      <FilterForm site={site} view={view} filter={{ stage, date }} />
      <Panel title={photos ? "Progress gallery" : "Daily activity log"}>
        {!entries.length && (
          <p>
            <T text="No matching" />{" "}
            {photos ? <T text="photos" /> : <T text="entries" />}{" "}
            <T text="yet." />
          </p>
        )}
        <div
          className={
            photos ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "space-y-4"
          }
        >
          {entries.slice(0, 12).map((row) => {
            const src = "/api/site/photos?id=" + row.id;
            return (
              <article
                className="min-w-0 space-y-3 break-words rounded-xl border p-4"
                key={row.id}
              >
                {"caption" in row ? (
                  <a
                    target="_blank"
                    rel="noopener"
                    href={src}
                    className="block space-y-3 font-medium hover:underline"
                  >
                    <Image
                      className="aspect-[4/3] w-full rounded-lg bg-slate-50 object-contain"
                      unoptimized
                      width={600}
                      height={450}
                      alt={row.caption}
                      src={src + "&thumb=1"}
                    />
                    {row.caption}
                  </a>
                ) : (
                  <>
                    <h3 className="font-semibold">
                      {iso(row.date)} ·{" "}
                      {row.stage?.name ?? <T text="General site" />}
                      {row.weather ? " · " + row.weather : ""}
                    </h3>
                    <p className="whitespace-pre-wrap">{row.activity}</p>
                    {row.blockers && (
                      <p className="whitespace-pre-wrap rounded-lg bg-amber-50 p-3 text-amber-950">
                        <T text="Delays and next steps ·" /> {row.blockers}
                      </p>
                    )}
                    {site.canEdit && (
                      <Expand title="Edit activity">
                        <LogForm
                          key={JSON.stringify(row)}
                          site={site}
                          filter={values}
                          row={row}
                        />
                      </Expand>
                    )}
                  </>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span>
                    {photos &&
                      iso(row.date) +
                        " · " +
                        (row.stage?.name ?? "General site") +
                        " · "}
                    {row.author}
                  </span>
                  <Action
                    site={site}
                    resource={resource}
                    id={row.id}
                    kind="archive"
                  />
                </div>
              </article>
            );
          })}
        </div>
        <nav className="flex gap-4 text-teal-800 underline">
          {page > 1 && (
            <Link href={url(page - 1)}>
              <T text="Newer" />
            </Link>
          )}
          {entries.length > 12 && (
            <Link href={url(page + 1)}>
              <T text="Older" />
            </Link>
          )}
        </nav>
      </Panel>
      <Archive
        site={site}
        resource={resource}
        rows={archived.map((r) => ({
          id: r.id,
          label:
            iso(r.date) +
            " · " +
            ("caption" in r ? r.caption : r.activity.slice(0, 120)),
        }))}
      />
    </>
  );
}
