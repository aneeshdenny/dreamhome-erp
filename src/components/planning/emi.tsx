"use client";
import { T } from "@/components/mobile/language";
import { useMemo, useState } from "react";
import { Calculator } from "lucide-react";
import { calculateEmi, type Scenario } from "@/lib/emi";
import { formatCurrency as money } from "@/lib/formatters";
type Option = {
  id: string;
  title: string;
  limit: string;
  principal: string | null;
  rate: string;
};

function defaults(loan?: Option) {
  return {
    principal:
      loan?.principal && loan.principal !== "0"
        ? loan.principal
        : (loan?.limit ?? "1000000"),
    rate: loan?.rate ?? "8.5",
    term: "120",
    extra: "",
    after: "12",
  };
}
export function EmiCalculator({ options }: { options: Option[] }) {
  const [selected, select] = useState(options[0]?.id ?? "");
  const [input, setInput] = useState<Scenario>(() => defaults(options[0]));
  const result = useMemo(() => calculateEmi(input), [input]);
  const loan = options.find((l) => l.id === selected);
  function field(key: keyof Scenario, label: string, step = "0.01") {
    return (
      <label className="grid min-w-0 gap-1 text-sm font-medium">
        <T text={label} />
        <input
          className="min-w-0 rounded-lg border p-2.5"
          type="number"
          step={step}
          min={key === "after" || key === "term" ? 1 : 0}
          value={input[key]}
          placeholder={key === "extra" ? "0" : ""}
          onChange={(e) => setInput({ ...input, [key]: e.target.value })}
        />
      </label>
    );
  }
  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="space-y-4 rounded-2xl border bg-white p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <Calculator size={19} className="text-teal-700" />{" "}
            <T text="Loan EMI calculator" />
          </h2>
          <label className="grid gap-1 text-sm font-medium">
            <T text="Starting figures" />
            <select
              className="min-w-0 max-w-full truncate rounded-lg border p-2.5"
              value={selected}
              onChange={(e) => {
                select(e.target.value);
                setInput(
                  defaults(options.find((l) => l.id === e.target.value)),
                );
              }}
            >
              {options.map((l) => (
                <option value={l.id} key={l.id}>
                  {l.title}
                </option>
              ))}
              <option value="">
                <T text="Custom example" />
              </option>
            </select>
          </label>
          <p className="text-xs text-slate-600">
            {!loan ? (
              <T text="Sample values. Enter your own figures to compare." />
            ) : !loan.principal || loan.principal === "0" ? (
              <T text="Starts with the sanctioned limit because there is no confirmed positive balance." />
            ) : (
              <T text="Starts with the recorded outstanding principal." />
            )}{" "}
            <T text="Changes here stay in this calculator." />
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {field("principal", "Principal (₹)")}
            {field("rate", "Annual rate (%)", "0.00001")}
            {field("term", "Term in months", "1")}
            {field("extra", "One-time prepayment (₹)")}
            {Number(input.extra) > 0 &&
              field("after", "After instalment number", "1")}
          </div>
        </section>
        <section
          aria-live="polite"
          className="budget-panel flex flex-col justify-center gap-5 rounded-2xl p-6 text-white"
        >
          {"error" in result ? (
            <p>
              <T text={result.error ?? ""} />
            </p>
          ) : (
            <>
              <div>
                <p className="text-sm text-teal-100">
                  <T text="Monthly instalment" />
                </p>
                <p className="mt-1 text-4xl font-semibold">
                  {money(result.emi)}
                </p>
              </div>
              <div className="flex h-3 overflow-hidden rounded-full bg-amber-300">
                <div
                  className="bg-teal-300"
                  style={{
                    width: (100 * Number(input.principal)) / result.total + "%",
                  }}
                />
              </div>
              <dl className="grid grid-cols-2 gap-5">
                {Object.entries({
                  Principal: money(Number(input.principal)),
                  "Total interest": money(result.interest),
                  "Total repayment": money(result.total),
                  Payoff: result.rows.length + " months",
                }).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-sm text-teal-100">
                      <T text={label} />
                    </dt>
                    <dd className="font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
              {Number(input.extra) > 0 && (
                <p className="border-t border-white/20 pt-3">
                  <T text="Interest saved" /> {money(result.saved)} ·{" "}
                  {result.monthsSaved} <T text="months saved" />
                </p>
              )}
            </>
          )}
        </section>
      </div>
      <p className="text-sm leading-6 text-slate-600">
        <T text="Fixed annual rate, monthly reducing balance, no fees. A prepayment follows the chosen instalment and keeps the EMI unchanged. The last payment clears rounding differences. Check your lender’s schedule before making a payment." />
      </p>
      {!("error" in result) && (
        <section className="rounded-2xl border bg-white p-5">
          <h2 className="mb-4 font-semibold">
            <T text="Repayment schedule" />
          </h2>
          <div className="max-h-96 overflow-auto">
            <table className="w-full whitespace-nowrap text-right text-sm">
              <thead className="sticky top-0">
                <tr>
                  {[
                    "Month",
                    "Paid",
                    "Principal incl. extra",
                    "Interest",
                    "Extra",
                    "Balance",
                  ].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.rows.map((r) => (
                  <tr
                    className={r.extra ? "bg-teal-50" : "border-t"}
                    key={r.month}
                  >
                    <td>{r.month}</td>
                    {[
                      r.payment,
                      r.principal,
                      r.interest,
                      r.extra,
                      r.balance,
                    ].map((v, i) => (
                      <td key={i}>{money(v)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
