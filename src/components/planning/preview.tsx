"use client";
import { T, useT } from "@/components/mobile/language";
import { useState } from "react";
import Decimal from "decimal.js";
import { costProjection, fromProgress } from "@/lib/forecast";
import { formatCurrency as money } from "@/lib/formatters";

export function CostPreview({
  billed,
  unpaid,
  contingency,
  budget,
}: {
  billed: string;
  unpaid: string;
  contingency: string;
  budget: string | null;
}) {
  const t = useT();

  const [mode, setMode] = useState("remaining");
  const [value, setValue] = useState("");
  const progress = mode === "progress";
  const valid =
    /^\d{1,13}(\.\d{1,2})?$/.test(value) &&
    (!progress || (+value > 0 && +value <= 100));
  const estimate = valid
    ? costProjection(
        billed,
        unpaid,
        progress ? fromProgress(billed, value) : value,
        contingency,
      )
    : null;
  const variance =
    estimate && budget ? new Decimal(budget).minus(estimate.final) : null;
  return (
    <div className="space-y-3 rounded-xl bg-slate-50 p-4">
      <p className="font-medium">
        <T text="Try a cost estimate" />
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <select
          className="min-w-0 rounded-md border bg-white p-2"
          aria-label={t("Estimate using")}
          value={mode}
          onChange={(e) => {
            setMode(e.target.value);
            setValue("");
          }}
        >
          <option value="remaining">
            <T text="Unbilled work (₹)" />
          </option>
          {Number(billed) > 0 && (
            <option value="progress">
              <T text="Work completed (%)" />
            </option>
          )}
        </select>
        <input
          type="number"
          step=".01"
          min={progress ? ".01" : "0"}
          max={progress ? "100" : undefined}
          className="min-w-0 rounded-md border bg-white p-2"
          aria-label={t("Preview value")}
          value={value}
          placeholder={progress ? "Enter percentage" : "Enter estimated cost"}
          onChange={(e) => setValue(e.target.value)}
        />
      </div>
      <div aria-live="polite">
        {estimate ? (
          <dl className="grid gap-2 sm:grid-cols-3">
            <div>
              <dt>
                <T text="Estimated final cost" />
              </dt>
              <dd className="font-semibold">{money(estimate.final)}</dd>
            </div>
            <div>
              <dt>
                <T text="Still to pay" />
              </dt>
              <dd className="font-semibold">{money(estimate.needed)}</dd>
            </div>
            {variance && (
              <div>
                <dt>
                  {variance.lt(0) ? (
                    <T text="Over budget" />
                  ) : (
                    <T text="Budget left" />
                  )}
                </dt>
                <dd className="font-semibold">{money(variance.abs())}</dd>
              </div>
            )}
          </dl>
        ) : (
          value && (
            <p className="text-rose-700">
              {progress ? (
                <T text="Enter 0.01 to 100%." />
              ) : (
                <T text="Use a positive amount or zero, to the nearest paise." />
              )}
            </p>
          )
        )}
      </div>
      <p className="text-xs text-slate-600">
        <T text="Preview only ·" /> {contingency}
        <T text="% contingency on future work. The saved plan and cash flow stay unchanged." />
      </p>
    </div>
  );
}
