import {requirePage} from "@/lib/auth"
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { currentProject } from "@/services/finance/service";
import { sum } from "@/services/finance/money";
import { statuses } from "@/lib/tracking";
import { formatCurrency as money } from "@/lib/formatters";
import { FinancePage, Panel, Field } from "@/components/finance";
import { FinanceForm } from "@/components/finance-form";
import type { Vendor, ConstructionStage } from "@prisma/client";

export const dynamic = "force-dynamic";
function Entry({
  kind,
  row,
}: {
  kind: "vendor" | "stage";
  row?: Vendor | ConstructionStage;
}) {
  const vendor = row && "contractor" in row ? row : null;
  const stage = row && "status" in row ? row : null;
  return (
    <FinanceForm
      endpoint="/api/construction"
      label={(row ? "Save " : "Add ") + kind}
    >
      <input type="hidden" name="kind" value={kind} />
      {row && <input type="hidden" name="id" value={row.id} />}
      <Field
        label="Name"
        name="name"
        required
        maxLength={120}
        defaultValue={row?.name}
      />
      {kind === "vendor" ? (
        <>
          <label className="grid gap-2 text-sm">
            Role
            <select
              name="role"
              defaultValue={vendor?.contractor ? "contractor" : "vendor"}
              className="rounded border p-2"
            >
              <option value="vendor">Vendor</option>
              <option value="contractor">Contractor</option>
            </select>
          </label>
          <Field
            label="Trade or service"
            name="trade"
            maxLength={100}
            defaultValue={vendor?.trade ?? ""}
          />
          <Field
            label="Phone"
            type="tel"
            name="phone"
            maxLength={40}
            defaultValue={vendor?.phone ?? ""}
          />
        </>
      ) : (
        <>
          <label className="grid gap-2 text-sm">
            Status
            <select
              name="status"
              defaultValue={stage?.status}
              className="rounded border p-2"
            >
              {Object.entries(statuses).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <Field
            label="Stage budget (₹)"
            type="number"
            min="0"
            step="0.01"
            name="budget"
            defaultValue={stage?.budget?.toString() ?? ""}
          />
        </>
      )}
    </FinanceForm>
  );
}

export default async function Construction() {
 await requirePage("VIEWER");
  const project = await currentProject();
  if (!project)
    return (
      <FinancePage title="Vendors & stages" intro="Create a project first.">
        <Link href="/settings">Open settings</Link>
      </FinancePage>
    );
  const projectId = project.id;
  const include = {
    expenses: {where:{deletedAt:null}, select: { amount: true, paidAmount: true } },
  } as const;
  const [vendors, stages] = await prisma.$transaction([
    prisma.vendor.findMany({
      where: { projectId },
      orderBy: { name: "asc" },
      include,
    }),
    prisma.constructionStage.findMany({
      where: { projectId },
      orderBy: { name: "asc" },
      include,
    }),
  ]);
  return (
    <FinancePage
      title="Vendors & stages"
      intro={
        project.name +
        " · Assign vendors and stages when adding or editing expenses."
      }
    >
      <Link className="text-sm text-teal-800 underline" href="/expenses">
        Manage expenses
      </Link>
      <div className="grid gap-6 lg:grid-cols-2">
        {[
          { title: "Vendors & contractors", kind: "vendor", rows: vendors },
          { title: "Construction stages", kind: "stage", rows: stages },
        ].map((group) => (
          <Panel
            key={group.kind}
            title={group.title + " · " + group.rows.length}
          >
            <Entry kind={group.kind === "vendor" ? "vendor" : "stage"} />
            {group.rows.map((row) => {
              const total = sum(row.expenses);
              const paid = sum(
                row.expenses.map((e) => ({ amount: e.paidAmount })),
              );
              return (
                <article
                  key={row.id}
                  className="space-y-2 border-t py-4 text-sm"
                >
                  <h3 className="text-base font-semibold">{row.name}</h3>
                  {"contractor" in row ? (
                    <p>
                      {[
                        row.contractor ? "Contractor" : "Vendor",
                        row.trade,
                        row.phone,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  ) : (
                    <p>
                      {statuses[row.status]}
                      {row.budget &&
                        " · Budget " +
                          money(row.budget) +
                          " · " +
                          money(row.budget.minus(total).abs()) +
                          (total.gt(row.budget)
                            ? " over budget"
                            : " remaining")}
                    </p>
                  )}
                  <p>
                    Total {money(total)} · Paid {money(paid)} · Due{" "}
                    {money(total.minus(paid))}
                  </p>
                  <Link
                    className="text-teal-800 underline"
                    href={"/expenses?" + group.kind + "=" + row.id}
                  >
                    View expenses ({row.expenses.length})
                  </Link>
                  <details>
                    <summary className="mb-2 cursor-pointer font-medium">
                      Edit {group.kind}
                    </summary>
                    <Entry
                      key={JSON.stringify(row)}
                      kind={"contractor" in row ? "vendor" : "stage"}
                      row={row}
                    />
                  </details>
                </article>
              );
            })}
          </Panel>
        ))}
      </div>
    </FinancePage>
  );
}
