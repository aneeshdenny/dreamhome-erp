import { T } from "@/components/mobile/language";
import type { Money } from "@/services/finance/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/formatters";
import type { ReactNode } from "react";

export function FinancePage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <main className="flex-1 bg-zinc-50 px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header>
          <h1 className="text-3xl font-bold tracking-tight">
            <T text={title} />
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            <T text={intro} />
          </p>
        </header>
        {children}
      </div>
    </main>
  );
}

export function Panel({
  title,
  children,
  id,
}: {
  title: string;
  id?: string;
  children: ReactNode;
}) {
  return (
    <Card id={id} className="min-w-0">
      <CardHeader>
        <CardTitle>{id ? title : <T text={title} />}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  );
}

export function Totals({
  values,
}: {
  values: Record<string, number | Money | null>;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Object.entries(values).map(([label, amount]) => (
        <Panel key={label} title={label}>
          <p className="text-2xl font-semibold tabular-nums">
            {amount === null ? <T text="Pending" /> : formatCurrency(amount)}
          </p>
        </Panel>
      ))}
    </div>
  );
}

export function Ledger({
  labels,
  rows,
}: {
  labels: string[];
  rows: { id: string; cells: ReactNode[] }[];
}) {
  if (!rows.length)
    return (
      <p className="text-sm text-zinc-500">
        <T text="No records yet." />
      </p>
    );
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm tabular-nums">
        <thead>
          <tr>
            {labels.map((label) => (
              <th
                key={label}
                className="py-2 pr-4 font-medium text-zinc-500 last:text-right"
              >
                <T text={label} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr id={"row-" + row.id} key={row.id} className="border-t">
              {row.cells.map((cell, i) => (
                <td key={labels[i]} className="py-3 pr-4 last:text-right">
                  {typeof cell === "string" &&
                  [
                    "Status",
                    "Method",
                    "Shift",
                    "Type",
                    "Interval",
                    "Channel",
                  ].includes(labels[i]) ? (
                    <T text={cell} />
                  ) : (
                    cell
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Field({
  label,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      <T text={label} />
      <input
        className="min-w-0 rounded-md border bg-white px-3 py-2 font-normal"
        {...props}
      />
    </label>
  );
}
