"use client";
import { T } from "@/components/mobile/language";

import { createContext, useContext } from "react";
import type { Expense } from "./types";
type Option = { id: string; name: string };
const Directory = createContext<{ vendors: Option[]; stages: Option[] }>({
  vendors: [],
  stages: [],
});
export function Options({
  value,
  children,
}: {
  value: { vendors: Option[]; stages: Option[] };
  children: React.ReactNode;
}) {
  return <Directory.Provider value={value}>{children}</Directory.Provider>;
}
export function AssignmentFields({ expense }: { expense?: Expense }) {
  const { vendors, stages } = useContext(Directory);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="grid min-w-0 gap-2 text-sm">
        <T text="Vendor / contractor" />
        <select
          className="min-w-0 rounded border p-2"
          name="vendorId"
          defaultValue={expense?.vendorId ?? ""}
        >
          <option value="">
            <T text="Unassigned" />
          </option>
          {vendors.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      </label>
      <label className="grid min-w-0 gap-2 text-sm">
        <T text="Construction stage" />
        <select
          className="min-w-0 rounded border p-2"
          name="stageId"
          defaultValue={expense?.stageId ?? ""}
        >
          <option value="">
            <T text="Unassigned" />
          </option>
          {stages.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-2 text-sm">
        <T text="Due date" />
        <input
          className="rounded border p-2"
          type="date"
          name="dueDate"
          defaultValue={
            expense?.dueDate
              ? new Date(expense.dueDate).toISOString().slice(0, 10)
              : ""
          }
        />
      </label>
      <p className="self-end text-xs text-zinc-500">
        <T
          text={
            "Manage these lists under Vendors & stages. Attach receipts after saving."
          }
        />
      </p>
    </div>
  );
}
