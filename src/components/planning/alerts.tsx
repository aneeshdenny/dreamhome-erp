import { T } from "@/components/mobile/language";
import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { budgetSnapshot, type Budget } from "@/services/planning/budget";
import { day } from "@/services/finance/report";
import { formatCurrency as money } from "@/lib/formatters";

export function BudgetAlerts({
  budget,
  compact = false,
}: {
  budget: Budget;
  compact?: boolean;
}) {
  const { alerts, estimate, overall } = budget;
  const excess =
    estimate.final && overall.budget
      ? estimate.final.minus(overall.budget)
      : null;
  const predicted = excess?.gt(0) && overall.variance?.gte(0);
  if (!alerts.length && !predicted) return null;
  const severe = alerts.some((a) => a.threshold === 100);
  return (
    <aside
      aria-label="Budget alerts"
      className={
        "space-y-2 rounded-xl border p-4 text-sm " +
        (severe
          ? "border-red-200 bg-red-50 text-red-950"
          : "border-amber-200 bg-amber-50 text-amber-950")
      }
    >
      <div className="flex flex-wrap justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <TriangleAlert size={17} />
          <T text="Budget alerts" />
        </h2>
        {compact && (
          <Link className="underline" href="/planning">
            <T text="Review plan" />
          </Link>
        )}
      </div>
      {predicted && (
        <p>
          <T text="Forecast exceeds the project budget by" /> {money(excess!)}.
        </p>
      )}
      {(compact ? alerts.slice(0, 3) : alerts).map((a) => (
        <p key={a.scope + a.id}>
          <strong>
            <T text={a.scope} /> · {a.name}
          </strong>{" "}
          —{" "}
          {a.used === null ? (
            <T text="Zero budget" />
          ) : (
            <T text={a.threshold + "% threshold reached"} />
          )}{" "}
          · {money(a.actual)} <T text="of" /> {money(a.budget!)}
          {a.variance?.lt(0) && (
            <>
              {" "}
              · {money(a.variance.abs())} <T text="over" />
            </>
          )}
        </p>
      ))}
      {compact && alerts.length > 3 && (
        <Link href="/planning" className="block underline">
          <T text="View" /> {alerts.length - 3} <T text="more" />
        </Link>
      )}
    </aside>
  );
}

export async function DashboardAlerts() {
  const budget = await prisma.$transaction(
    async (tx) => {
      const project = await tx.project.findFirst({
        orderBy: { createdAt: "asc" },
      });
      return project
        ? (await budgetSnapshot(tx, project, day(new Date()))).budget
        : null;
    },
    { isolationLevel: "RepeatableRead" },
  );
  return budget ? <BudgetAlerts budget={budget} compact /> : null;
}
