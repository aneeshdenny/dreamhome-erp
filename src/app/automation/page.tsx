import { T } from "@/components/mobile/language";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { currentProject } from "@/services/finance/service";
import { today } from "@/services/site/common";
import { FinancePage, Field, Ledger, Panel } from "@/components/finance";
import { Action, hint } from "@/components/automation/controls";
import { Select } from "@/components/site/controls";
import { Scanner } from "@/components/automation/uploads";
import { Bank } from "@/components/automation/bank";
import { Recurring } from "@/components/automation/recurring";
import { Notifications } from "@/components/automation/notifications";

const sections = [
  ["receipts", "Receipt scanner"],
  ["recurring", "Recurring bills & EMIs"],
  ["reminders", "Reminders"],
  ["bank", "Bank reconciliation"],
  ["reports", "Scheduled reports"],
];

export default async function AutomationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requirePage("EDITOR");
  const query = await searchParams;
  const admin = user.role === "ADMIN";
  const view = sections.find(([key]) => key === query.view)?.[0] ?? "receipts";
  if (!admin && view !== "receipts") redirect("/automation");
  const project = await currentProject();
  if (!project)
    return (
      <FinancePage
        title="Automation"
        intro="Create a project in Settings to begin."
      >
        <Link href="/settings">
          <T text="Settings" />
        </Link>
      </FinancePage>
    );
  const projectId = project.id;
  const state = typeof query.state === "string" ? query.state : undefined;
  const page = Math.min(
    100000,
    Math.max(1, Math.floor(Number(query.page)) || 1),
  );
  const receipt = typeof query.receipt === "string" ? query.receipt : undefined;
  const categories = await prisma.expenseCategory.findMany({
    orderBy: { name: "asc" },
    select: { name: true, id: true },
  });
  const rules =
    admin && view === "receipts"
      ? await prisma.categoryRule.findMany({
          where: { projectId },
          include: { category: true },
          orderBy: { keyword: "asc" },
        })
      : [];
  return (
    <FinancePage
      title="Automation"
      intro={project.name + " · All schedules use India Standard Time"}
    >
      {admin && (
        <nav aria-label="Automation" className="flex flex-wrap gap-2">
          {sections.map(([key, label]) => (
            <Link
              key={key}
              href={"/automation?view=" + key}
              aria-current={view === key ? "page" : undefined}
              className="rounded-lg border bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-teal-50 aria-[current=page]:border-teal-800 aria-[current=page]:bg-teal-800 aria-[current=page]:text-white"
            >
              <T text={label} />
            </Link>
          ))}
        </nav>
      )}
      {view === "receipts" && (
        <div className={admin ? "grid gap-5 lg:grid-cols-2" : "max-w-2xl"}>
          <Panel
            title={receipt ? "Read an existing receipt" : "Scan a receipt"}
          >
            <p className={hint}>
              <T text="Local English text recognition for PNG, JPEG or the first page of a PDF, up to 5 MiB." />{" "}
              {receipt ? (
                <T text="Reading an attachment leaves the expense unchanged." />
              ) : (
                <T text="Review the suggested amount, date and category before saving." />
              )}
            </p>
            <Scanner
              key={receipt ?? "new"}
              receipt={receipt}
              categories={categories}
              today={today()}
            />
          </Panel>
          {admin && (
            <Panel title="Automatic categorization">
              <p className={hint}>
                <T text="Receipt text and new expense descriptions are checked for keywords. The longest matching rule wins, followed by category names and common construction terms. You can override a suggestion." />
              </p>
              {categories.length ? (
                <Action
                  projectId={projectId}
                  kind="category"
                  label="Save keyword rule"
                >
                  <Field
                    label="Keyword or phrase"
                    name="keyword"
                    maxLength={80}
                    placeholder="e.g. steel bars"
                    required
                  />
                  <Select
                    label="Category"
                    name="categoryId"
                    options={categories}
                  />
                </Action>
              ) : (
                <Link href="/settings" className="underline">
                  <T text="Create categories in Settings" />
                </Link>
              )}
              <Ledger
                labels={["Keyword", "Category", "Action"]}
                rows={rules.map((r) => ({
                  id: r.id,
                  cells: [
                    r.keyword,
                    r.category.name,
                    <Action
                      key="remove"
                      id={r.id}
                      projectId={projectId}
                      kind="removeRule"
                      label="Remove"
                    />,
                  ],
                }))}
              />
            </Panel>
          )}
        </div>
      )}
      {view === "recurring" && (
        <Recurring {...{ projectId, page, state, categories }} />
      )}
      {view === "bank" && <Bank {...{ projectId, page, state }} />}
      {(view === "reminders" || view === "reports") && (
        <Notifications {...{ projectId, page, view }} />
      )}
    </FinancePage>
  );
}
