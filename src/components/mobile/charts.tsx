"use client";
import { useState } from "react";
import Link from "next/link";
import { formatCurrency as money } from "@/lib/formatters";
import { useLanguage, useT } from "./language";
type Row = { id: string; name: string; amount: number; paid: number };
type Metric = "amount" | "paid" | "due";
const value = (r: Row, m: Metric) =>
  m === "due" ? Math.max(0, r.amount - r.paid) : r[m];
const hue = { amount: "bg-teal-600", paid: "bg-sky-600", due: "bg-amber-500" };
export function ExpenseChart({
  rows,
  category = false,
  from,
  to,
}: {
  rows: Row[];
  category?: boolean;
  from: string;
  to: string;
}) {
  const t = useT(),
    lang = useLanguage();
  const [metric, setMetric] = useState<Metric>("amount");
  const [selected, setSelected] = useState("");
  const active =
    rows.find((r) => r.id === selected) ?? rows[category ? 0 : rows.length - 1];
  if (!active)
    return (
      <p className="text-sm text-zinc-500">
        {t("No activity for these dates.")}
      </p>
    );
  const max = Math.max(...rows.map((row) => value(row, metric)), 1);
  const total = rows.reduce((sum, r) => sum + value(r, metric), 0);
  const label = (row: Row) =>
    category
      ? row.id === "none"
        ? t("Uncategorized")
        : row.name
      : new Date(row.id + "-01T00:00:00Z").toLocaleDateString(
          lang === "ml" ? "ml-IN" : "en-IN",
          { month: "short", year: "2-digit", timeZone: "UTC" },
        );
  const query = new URLSearchParams({ from, to });
  if (category) query.set("category", active.id);
  else {
    const first = active.id + "-01";
    const end = new Date(first + "T00:00:00Z");
    end.setUTCMonth(end.getUTCMonth() + 1, 0);
    const last = end.toISOString().slice(0, 10);
    query.set("from", from && from > first ? from : first);
    query.set("to", to && to < last ? to : last);
  }
  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex flex-wrap gap-1">
        {(["amount", "paid", "due"] as const).map((m) => (
          <button
            type="button"
            key={m}
            aria-pressed={m === metric}
            className="rounded-lg border px-3 py-1.5 text-xs font-medium aria-pressed:bg-teal-800 aria-pressed:text-white"
            onClick={() => setMetric(m)}
          >
            {t(m === "amount" ? "Total" : m === "paid" ? "Paid" : "Due")}
          </button>
        ))}
      </div>
      <div
        className={
          category
            ? "grid max-h-56 gap-1 overflow-auto"
            : "flex h-56 gap-2 overflow-x-auto border-b px-1"
        }
      >
        {rows.map((row) => {
          const n = value(row, metric),
            chosen = row.id === active.id;
          const portion = (n / max) * 100 + "%";
          const text = label(row);
          return (
            <button
              type="button"
              key={row.id}
              aria-pressed={chosen}
              aria-label={text + " · " + money(n)}
              title={text + " · " + money(n)}
              onFocus={() => setSelected(row.id)}
              onClick={() => setSelected(row.id)}
              onMouseEnter={() => setSelected(row.id)}
              className={
                category
                  ? "rounded-lg p-2 text-left text-xs hover:bg-slate-50 aria-pressed:bg-teal-50"
                  : "flex min-w-12 flex-1 flex-col items-center justify-end gap-2 rounded-t-lg p-1.5 text-xs hover:bg-slate-50 aria-pressed:bg-teal-50"
              }
            >
              {category ? (
                <>
                  <span className="flex flex-wrap justify-between gap-1">
                    <span className="break-all">{text}</span>
                    <strong>{money(n)}</strong>
                  </span>
                  <span className="mt-2 block h-2 rounded-full bg-zinc-100">
                    <span
                      className={"block h-full rounded-full " + hue[metric]}
                      style={{ width: portion }}
                    />
                  </span>
                </>
              ) : (
                <>
                  <span className="flex h-40 w-full items-end justify-center">
                    <span
                      className={
                        "block w-full max-w-11 rounded-t-md " +
                        hue[metric] +
                        (chosen ? "" : " opacity-60")
                      }
                      style={{ height: portion, minHeight: n ? 3 : 0 }}
                    />
                  </span>
                  <span className="min-h-8">{text}</span>
                </>
              )}
            </button>
          );
        })}
      </div>
      <div
        className="grid gap-1 rounded-xl border bg-slate-50 p-3 text-sm"
        aria-live="polite"
      >
        <strong className="break-words">
          {label(active)} · {money(value(active, metric))} ·{" "}
          {total ? ((value(active, metric) / total) * 100).toFixed(1) : 0}%
        </strong>
        <span>
          {t("Paid")} {money(active.paid)} · {t("Due")}{" "}
          {money(value(active, "due"))}
        </span>
        {(!category || active.id !== "none") && (
          <Link
            href={"/expenses?" + query.toString()}
            className="w-fit font-medium text-teal-800 underline"
          >
            {t("View expenses")} →
          </Link>
        )}
      </div>
    </div>
  );
}
