import { T } from "@/components/mobile/language";
import Link from "next/link";
import type { Quotation } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { Field, Panel } from "@/components/finance";
import { formatCurrency as money } from "@/lib/formatters";
import { iso } from "@/services/site/common";
import {
  Action,
  Archive,
  Expand,
  Note,
  Select,
  SiteForm,
  StageField,
  WorkDate,
  type Site,
} from "./controls";

function QuoteForm({
  site,
  contractors,
  row,
}: {
  site: Site;
  contractors: { id: string; name: string }[];
  row?: Quotation;
}) {
  return (
    <SiteForm
      site={site}
      kind="quote"
      id={row?.id}
      label={row ? "Update quotation" : "Save quotation"}
    >
      <Select
        name="vendorId"
        label="Contractor"
        options={contractors}
        value={row?.vendorId}
      />
      <StageField site={site} required value={row?.stageId} />
      <Field
        name="scope"
        required
        label="Scope of work"
        placeholder="Ground floor tiling"
        maxLength={180}
        defaultValue={row?.scope}
      />
      <Field
        name="amount"
        label="Total quote (₹)"
        required
        type="number"
        min=".01"
        step=".01"
        defaultValue={row?.amount.toString()}
      />
      <WorkDate
        site={site}
        label="Quotation date"
        value={row ? iso(row.date) : undefined}
      />
      <Field
        name="validUntil"
        label="Valid through"
        type="date"
        defaultValue={row?.validUntil ? iso(row.validUntil) : ""}
      />
      <Note
        label="Terms, inclusions and exclusions"
        name="terms"
        value={row?.terms}
      />
    </SiteForm>
  );
}
export async function Quotes({ site }: { site: Site }) {
  const { projectId } = site;
  const [contractors, quotes] = await prisma.$transaction([
    prisma.vendor.findMany({
      where: { projectId, contractor: true },
      select: { name: true, id: true },
      orderBy: { name: "asc" },
    }),
    prisma.quotation.findMany({
      where: { projectId, ...(site.admin ? {} : { archivedAt: null }) },
      include: { vendor: true, stage: true },
      orderBy: [
        { stage: { name: "asc" } },
        { scopeKey: "asc" },
        { amount: "asc" },
        { date: "desc" },
      ],
    }),
  ]);
  const groups = new Map<string, typeof quotes>();
  for (const q of quotes)
    if (!q.archivedAt) {
      const key = q.stageId + ":" + q.scopeKey;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(q);
    }
  const expired = (q: Quotation) =>
    q.validUntil && iso(q.validUntil) < site.today;
  return (
    <>
      <Panel title="Contractor quotations">
        <p>
          <T text="Use the same stage and scope of work to compare offers. The lowest valid price is highlighted. Check taxes, quantities and terms before awarding. Awards do not create expenses." />
        </p>
        <div className="flex flex-wrap gap-4 font-medium text-teal-800 underline">
          <Link href="/construction?view=directory">
            <T text="Manage contractors" />
          </Link>
          <Link href="/construction">
            <T text="Manage stages" />
          </Link>
        </div>
        {!contractors.length || !site.stages.length ? (
          <p>
            <T text="Add a contractor and a stage to start comparing offers." />
          </p>
        ) : (
          site.canEdit && (
            <Expand title="Add a quotation" open={!groups.size}>
              <QuoteForm site={site} contractors={contractors} />
            </Expand>
          )
        )}
      </Panel>
      {[...groups].map(([key, rows]) => {
        const lowest = rows.find((q) => !expired(q));
        const winner = rows.find((q) => q.awardedAt);
        return (
          <Panel key={key} title={rows[0].stage.name + " · " + rows[0].scope}>
            <p>
              {rows.length} <T text="offers ·" />{" "}
              {winner
                ? "Awarded to " + winner.vendor.name
                : lowest
                  ? "Lowest valid offer " + money(lowest.amount)
                  : "All offers expired"}
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              {rows.map((q) => (
                <article
                  key={q.id}
                  className={
                    "min-w-0 space-y-3 rounded-xl border p-4 " +
                    (q.awardedAt ? "border-teal-600 bg-teal-50" : "")
                  }
                >
                  <h3 className="font-semibold">
                    {q.vendor.name} {q.awardedAt && "· Awarded"}
                  </h3>
                  <p className="text-xl font-semibold">{money(q.amount)}</p>
                  <p className="text-sm font-medium text-teal-800">
                    {expired(q) ? (
                      <T text="Expired" />
                    ) : lowest?.amount.eq(q.amount) ? (
                      "Lowest valid price"
                    ) : (
                      lowest &&
                      money(q.amount.minus(lowest.amount)) + " above lowest"
                    )}
                  </p>
                  <p className="text-xs text-slate-600">
                    {iso(q.date)} ·{" "}
                    {q.validUntil ? (
                      "Valid through " + iso(q.validUntil)
                    ) : (
                      <T text="No expiry date" />
                    )}
                  </p>
                  {q.terms && (
                    <p className="whitespace-pre-wrap break-words">{q.terms}</p>
                  )}
                  {site.canEdit && !q.awardedAt && (
                    <Expand title="Edit quotation">
                      <QuoteForm
                        key={JSON.stringify(q)}
                        site={site}
                        row={q}
                        contractors={contractors}
                      />
                    </Expand>
                  )}
                  {site.admin && (
                    <div className="flex flex-wrap gap-2">
                      {q.awardedAt ? (
                        <Action
                          site={site}
                          id={q.id}
                          kind="reopen"
                          resource="quote"
                        />
                      ) : (
                        <>
                          {!winner && !expired(q) && (
                            <Action
                              site={site}
                              id={q.id}
                              kind="award"
                              resource="quote"
                            />
                          )}
                          <Action
                            site={site}
                            id={q.id}
                            kind="archive"
                            resource="quote"
                          />
                        </>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </Panel>
        );
      })}
      <Archive
        site={site}
        resource="quote"
        rows={quotes
          .filter((q) => q.archivedAt)
          .map((q) => ({
            id: q.id,
            label: [q.vendor.name, q.stage.name, q.scope, money(q.amount)].join(
              " · ",
            ),
          }))}
      />
    </>
  );
}
