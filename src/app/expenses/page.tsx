import { T } from "@/components/mobile/language";
import { ExpenseFilters } from "@/components/expenses/expense-filters";
import { requirePage } from "@/lib/auth";
import { dateBounds, periodOf } from "@/services/finance/report";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { plain } from "@/services/finance/money";
import { prisma } from "@/lib/prisma";
import { dueWindow, methods } from "@/lib/tracking";
import { AddExpenseDialog } from "@/components/expenses/add-expense-dialog";
import { ExpensesTable } from "@/components/expenses/expenses-table";
import { Options } from "@/components/expenses/assignment-fields";
import { expenseRelations } from "@/services/expenses/tracking";
import { DueReminders } from "@/components/due-reminders";
import { FinancePage, Panel } from "@/components/finance";

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePage("VIEWER");
  const raw = await searchParams;
  const query = new URLSearchParams();
  for (const key of [
    "q",
    "category",
    "vendor",
    "stage",
    "status",
    "sort",
    "page",
    "method",
    "receipt",
    "from",
    "to",
  ]) {
    const value = raw[key];
    if (typeof value === "string" && value.trim())
      query.set(key, value.trim().slice(0, 150));
  }
  const period = periodOf(raw);
  if (!period)
    return (
      <FinancePage title="Expenses" intro="Choose a valid range of dates.">
        <Link href="/expenses">
          <T text="Reset dates" />
        </Link>
      </FinancePage>
    );
  const bounds = dateBounds(period);
  const q = query.get("q");
  const match = { contains: q ?? "", mode: "insensitive" } as const;
  const { start, end } = dueWindow();
  const where: Prisma.ExpenseWhereInput = {
    deletedAt: null,
    createdAt: { gte: bounds.start, lt: bounds.end },
    vendorId: query.get("vendor") ?? undefined,
    stageId: query.get("stage") ?? undefined,
    categoryId: query.get("category") ?? undefined,
    OR: q
      ? [
          { title: match },
          { note: match },
          { vendor: { name: match } },
          { stage: { name: match } },
          { category: { name: match } },
          { payments: { some: { deletedAt: null, reference: match } } },
          { receipts: { some: { deletedAt: null, name: match } } },
        ]
      : undefined,
  };
  const method = query.get("method");
  if (method && Object.hasOwn(methods, method))
    where.payments = {
      some: { deletedAt: null, method: method as keyof typeof methods },
    };
  const status = query.get("status");
  if (status === "paid") where.dueAmount = 0;
  if (["open", "overdue", "soon"].includes(status ?? ""))
    where.dueAmount = { gt: 0 };
  if (status === "overdue") where.dueDate = { lt: start };
  if (status === "soon") where.dueDate = { gte: start, lte: end };
  if (query.get("receipt") === "yes")
    where.receipts = { some: { deletedAt: null } };
  if (query.get("receipt") === "no")
    where.receipts = { none: { deletedAt: null } };
  const sort = query.get("sort");
  const order: Prisma.ExpenseOrderByWithRelationInput =
    sort === "due"
      ? { dueDate: { sort: "asc", nulls: "last" } }
      : sort === "balance"
        ? { dueAmount: { sort: "desc", nulls: "last" } }
        : sort === "amount"
          ? { amount: "desc" }
          : sort === "old"
            ? { createdAt: "asc" }
            : sort === "title"
              ? { title: "asc" }
              : { createdAt: "desc" };
  const options = {
    select: { name: true, id: true },
    orderBy: { name: "asc" },
  } as const;
  const [vendors, stages, categories, total] = await prisma.$transaction([
    prisma.vendor.findMany(options),
    prisma.constructionStage.findMany(options),
    prisma.expenseCategory.findMany(options),
    prisma.expense.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / 15));
  const page = Math.min(
    pages,
    Math.max(1, Math.floor(Number(query.get("page")) || 1)),
  );
  const expenses = await prisma.expense.findMany({
    where,
    include: expenseRelations,
    orderBy: [order, { id: "asc" }],
    skip: (page - 1) * 15,
    take: 15,
  });
  function href(n: number) {
    const params = new URLSearchParams(query);
    params.set("page", String(n));
    return "/expenses?" + params;
  }
  const input = "w-full min-w-0 rounded-md border bg-white p-2 text-sm";
  const select = (
    name: string,
    label: string,
    items: Record<string, string>,
  ) => (
    <label className="grid min-w-0 gap-1 text-xs font-medium">
      <T text={label} />
      <select
        name={name}
        className={input}
        defaultValue={query.get(name) ?? ""}
      >
        <option value="">
          {name === "sort" ? <T text="Newest first" /> : <T text="All" />}
        </option>
        {Object.entries(items).map(([key, value]) => (
          <option key={key} value={key}>
            {["category", "vendor", "stage"].includes(name) ? (
              value
            ) : (
              <T text={value} />
            )}
          </option>
        ))}
      </select>
    </label>
  );
  const choices = (rows: typeof vendors) =>
    Object.fromEntries(rows.map((r) => [r.id, r.name]));
  return (
    <FinancePage
      title="Expenses"
      intro="Select an expense to manage payments and attach receipts."
    >
      <DueReminders />
      <Options value={{ vendors, stages }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/construction?view=directory"
            className="text-sm text-teal-800 underline"
          >
            <T text="Manage vendors, contractors and stages" />
          </Link>
          <Link
            data-write
            className="text-sm font-medium text-teal-800 underline"
            href="/automation"
          >
            <T text="Scan receipt" />
          </Link>
          <div className="contents" data-write>
            <AddExpenseDialog />
          </div>
        </div>
        <Panel title={"Expenses · " + total + " found"}>
          <ExpenseFilters
            key={query.toString()}
            active={Array.from(query.keys()).some(
              (k) => k !== "page" && k !== "sort",
            )}
          >
            <form
              key={query.toString()}
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
              action="/expenses"
            >
              <label className="grid gap-1 text-xs font-medium sm:col-span-2">
                <T text="Search" />
                <input
                  type="search"
                  name="q"
                  defaultValue={q ?? ""}
                  className={input}
                  placeholder="Search expenses…"
                />
              </label>
              {select("category", "Category", choices(categories))}
              {select("vendor", "Vendor / contractor", choices(vendors))}
              {select("stage", "Stage", choices(stages))}
              {select("status", "Payment status", {
                open: "Unpaid balance",
                paid: "Fully paid",
                overdue: "Overdue",
                soon: "Due within 7 days",
              })}
              {select("method", "Payment method", methods)}
              {select("receipt", "Receipts", {
                yes: "Attached",
                no: "Missing",
              })}
              <label className="grid gap-1 text-xs font-medium">
                <T text="Recorded from (IST)" />
                <input
                  type="date"
                  name="from"
                  className={input}
                  defaultValue={period.from}
                />
              </label>
              <label className="grid gap-1 text-xs font-medium">
                <T text="Through (IST)" />
                <input
                  type="date"
                  name="to"
                  className={input}
                  defaultValue={period.to}
                />
              </label>
              {select("sort", "Sort by", {
                old: "Oldest first",
                title: "Title A–Z",
                amount: "Largest amount",
                balance: "Largest balance",
                due: "Earliest due date",
              })}
              <div className="flex items-end gap-4">
                <button className="rounded-md bg-teal-800 px-4 py-2 text-sm text-white">
                  <T text="Apply filters" />
                </button>
                <Link className="py-2 text-sm underline" href="/expenses">
                  <T text="Reset" />
                </Link>
              </div>
            </form>
          </ExpenseFilters>
          {expenses.length ? (
            <ExpensesTable expenses={plain(expenses)} />
          ) : (
            <p>
              <T text="No matching expenses." />
            </p>
          )}
          <nav
            className="flex justify-end gap-4 text-sm"
            aria-label="Expense pages"
          >
            {page > 1 && (
              <Link href={href(page - 1)} className="underline">
                <T text="Previous" />
              </Link>
            )}
            <T text="Page" /> {page} <T text="of" /> {pages}
            {page < pages && (
              <Link href={href(page + 1)} className="underline">
                <T text="Next" />
              </Link>
            )}
          </nav>
        </Panel>
      </Options>
    </FinancePage>
  );
}
