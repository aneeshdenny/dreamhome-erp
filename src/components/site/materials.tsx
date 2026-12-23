import { T } from "@/components/mobile/language";
import { prisma } from "@/lib/prisma";
import { Field, Panel, Ledger } from "@/components/finance";
import type { Material } from "@prisma/client";
import { iso } from "@/services/site/common";
import { inventory } from "@/services/site/balances";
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

function MaterialForm({ site, row }: { site: Site; row?: Material }) {
  return (
    <SiteForm
      site={site}
      kind="material"
      label={row ? "Update material" : "Add material"}
      id={row?.id}
    >
      <Field
        name="name"
        label="Material"
        placeholder="Cement"
        maxLength={120}
        required
        defaultValue={row?.name}
      />
      <Field
        name="unit"
        label="Stock unit"
        placeholder="bags, kg, m³"
        maxLength={20}
        required
        defaultValue={row?.unit}
      />
      <Field
        name="minimum"
        label="Low stock threshold"
        type="number"
        step=".001"
        min="0"
        defaultValue={row?.minimum.toString() ?? "0"}
      />
    </SiteForm>
  );
}

export async function Materials({ site }: { site: Site }) {
  const { projectId } = site;
  const materials = await prisma.material.findMany({
    where: { projectId },
    orderBy: { name: "asc" },
    include: {
      moves: {
        where: site.admin ? {} : { archivedAt: null },
        include: { stage: { select: { name: true } } },
      },
    },
  });
  const items = materials.map((m) => ({
    ...m,
    ...inventory(m.moves.filter((r) => !r.archivedAt)),
  }));
  const moves = items
    .flatMap((item) =>
      item.moves.map((m) => ({ ...m, material: item.name, unit: item.unit })),
    )
    .sort((a, b) => +b.date - +a.date || +b.createdAt - +a.createdAt);
  const active = moves.filter((m) => !m.archivedAt);
  const low = items.filter((m) => m.onHand.lte(m.minimum));
  return (
    <>
      <Metrics
        items={{
          Materials: items.length,
          "Low stock": low.length,
          Receipts: active.filter((m) => m.direction === "RECEIVED").length,
          "Usage entries": active.filter((m) => m.direction === "USED").length,
        }}
      />
      {low.length > 0 && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <T text="Reorder ·" />{" "}
          {low
            .map((m) => m.name + " (" + m.onHand + " " + m.unit + " left)")
            .join(", ")}
        </p>
      )}
      {site.canEdit && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Expand title="Add a material" open={!items.length}>
            <MaterialForm site={site} />
          </Expand>
          {!!items.length && (
            <Expand title="Receive or use stock">
              <SiteForm site={site} kind="move" label="Record movement">
                <Select
                  label="Material and unit"
                  name="materialId"
                  options={items.map((m) => ({
                    id: m.id,
                    name: m.name + " · " + m.unit,
                  }))}
                />
                <Select
                  name="direction"
                  label="Movement"
                  options={[
                    { id: "RECEIVED", name: "Received" },
                    { id: "USED", name: "Used" },
                  ]}
                />
                <Field
                  name="quantity"
                  label="Quantity"
                  type="number"
                  min=".001"
                  step=".001"
                  required
                />
                <WorkDate site={site} />
                <StageField site={site} />
                <Field label="Supplier or note" name="note" maxLength={200} />
              </SiteForm>
            </Expand>
          )}
        </div>
      )}
      <Panel title="Material inventory">
        <p>
          <T text="Use a receipt for opening stock. Quantities track site usage. Record purchases separately in Expenses." />
        </p>
        <Ledger
          labels={[
            "Material",
            "Unit",
            "Received",
            "Used",
            "On hand",
            "Minimum",
          ]}
          rows={items.map((m) => ({
            id: m.id,
            cells: [
              m.name,
              m.unit,
              m.received.toString(),
              m.used.toString(),
              <strong
                key="stock"
                className={
                  m.onHand.lte(m.minimum) ? "text-amber-800" : "text-teal-800"
                }
              >
                {m.onHand.toString()}
              </strong>,
              m.minimum.toString(),
            ],
          }))}
        />
        {site.canEdit && !!items.length && (
          <Expand title="Edit material and reorder level">
            {items.map((m) => (
              <div className="border-t py-3" key={m.id}>
                <MaterialForm
                  key={m.name + m.unit + m.minimum}
                  site={site}
                  row={m}
                />
              </div>
            ))}
          </Expand>
        )}
      </Panel>
      <Panel title="Stock movements">
        <Ledger
          labels={[
            "Date",
            "Material",
            "Movement",
            "Quantity",
            "Stage",
            "Note",
            ...(site.admin ? ["Action"] : []),
          ]}
          rows={active.map((m) => ({
            id: m.id,
            cells: [
              iso(m.date),
              m.material,
              m.direction === "USED" ? "Used" : "Received",
              m.quantity + " " + m.unit,
              m.stage?.name ?? "General site",
              m.note ?? "—",
              ...(site.admin
                ? [
                    <Action
                      key="action"
                      resource="move"
                      kind="archive"
                      id={m.id}
                      site={site}
                    />,
                  ]
                : []),
            ],
          }))}
        />
      </Panel>
      <Archive
        site={site}
        resource="move"
        rows={moves
          .filter((m) => m.archivedAt)
          .map((m) => ({
            id: m.id,
            label: [
              iso(m.date),
              m.material,
              m.direction,
              m.quantity,
              m.unit,
            ].join(" · "),
          }))}
      />
    </>
  );
}
