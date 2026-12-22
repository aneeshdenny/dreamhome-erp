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
          Budget alerts
        </h2>
        {compact && (
          <Link className="underline" href="/planning">
            Review plan
          </Link>
        )}
      </div>
      {predicted && (
        <p>Forecast exceeds the project budget by {money(excess!)}.</p>
      )}
      {(compact ? alerts.slice(0, 3) : alerts).map((a) => (
        <p key={a.scope + a.id}>
          <strong>
            {a.scope} · {a.name}
          </strong>{" "}
          —{" "}
          {a.used === null
            ? "Zero budget"
            : a.threshold + "% threshold reached"}{" "}
          · {money(a.actual)} of {money(a.budget!)}
          {a.variance?.lt(0) ? " · " + money(a.variance.abs()) + " over" : ""}
        </p>
      ))}
      {compact && alerts.length > 3 && (
        <Link href="/planning" className="block underline">
          View {alerts.length - 3} more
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
