import { T } from "@/components/mobile/language";
import Link from "next/link";
import {
  Calculator,
  ChartNoAxesCombined,
  ArrowLeftRight,
  Wallet,
} from "lucide-react";
import { requirePage } from "@/lib/auth";
import { FinancePage } from "@/components/finance";
import { loadPlanning } from "@/services/planning/load";
import { BudgetView, CashView } from "@/components/planning/budget";
import { EmiCalculator } from "@/components/planning/emi";
import { SettlementView } from "@/components/planning/settlement";

const tabs = [
  ["budget", "Budget & forecast", ChartNoAxesCombined],
  ["cash", "Cash flow", Wallet],
  ["emi", "EMI calculator", Calculator],
  ["settlement", "Settlement", ArrowLeftRight],
] as const;

export default async function Planning({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { role } = await requirePage("VIEWER");
  const selected = (await searchParams).view;
  const view = tabs.find((t) => t[0] === selected)?.[0] ?? "budget";
  const data = await loadPlanning();
  const admin = role === "ADMIN";
  return (
    <FinancePage
      title="Financial planning"
      intro={
        data
          ? data.budget.overall.name +
            " · All recorded costs · " +
            data.today +
            " (IST)"
          : "Set up a project to plan your finances."
      }
    >
      <nav
        aria-label="Financial planning"
        className="grid grid-cols-2 gap-1 rounded-xl border bg-white p-1.5 md:flex md:w-fit"
      >
        {tabs.map(([key, name, Icon]) => (
          <Link
            key={key}
            className="flex items-center justify-center gap-2 rounded-lg px-2 py-2.5 text-center text-sm font-medium text-slate-600 hover:bg-teal-50 aria-[current=page]:bg-teal-800 aria-[current=page]:text-white sm:px-4"
            aria-current={view === key ? "page" : undefined}
            href={"/planning?view=" + key}
          >
            <Icon size={16} className="hidden sm:block" />
            <T text={name} />
          </Link>
        ))}
      </nav>
      {view === "emi" ? (
        <EmiCalculator options={data?.options ?? []} />
      ) : !data ? (
        <p>
          {admin ? (
            <Link className="underline" href="/settings">
              <T text="Create your project in Settings" />
            </Link>
          ) : (
            "Ask an administrator to create the project."
          )}
        </p>
      ) : view === "settlement" ? (
        <SettlementView
          data={data.settlement}
          role={role}
          projectId={data.budget.overall.id!}
          today={data.today}
        />
      ) : view === "cash" ? (
        <CashView budget={data.budget} flow={data.flow} admin={admin} />
      ) : (
        <BudgetView budget={data.budget} admin={admin} />
      )}
    </FinancePage>
  );
}
