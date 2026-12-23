"use client";
import { T } from "@/components/mobile/language";
import { useState, type ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";

export function ExpenseFilters({
  children,
  active,
}: {
  children: ReactNode;
  active: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="flex w-full items-center gap-2 rounded-lg bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900 md:hidden"
        aria-expanded={open}
        aria-controls="expense-filters"
        onClick={() => setOpen(!open)}
      >
        <SlidersHorizontal size={16} />
        {open ? (
          <T text="Hide search and filters" />
        ) : (
          <T text="Search and filters" />
        )}
        {active ? <T text=" · Applied" /> : ""}
      </button>
      <div id="expense-filters" className={open ? "block" : "hidden md:block"}>
        {children}
      </div>
    </>
  );
}
