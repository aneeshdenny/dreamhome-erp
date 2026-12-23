"use client";
import { createContext, useContext, type ReactNode } from "react";
import { labels } from "@/lib/labels";

const Locale = createContext("en");
export function Language({
  language,
  children,
}: {
  language: string;
  children: ReactNode;
}) {
  return <Locale.Provider value={language}>{children}</Locale.Provider>;
}
export function useLanguage() {
  return useContext(Locale);
}
export function translate(text: string, language: string) {
  if (language !== "ml" || !text) return text;
  const key = text.trim().replace(/\s+/g, " ");
  if (Object.hasOwn(labels, key)) return text.replace(text.trim(), labels[key]);
  // These patterns apply only to interface labels with amounts or dates.
  const translateKey = (key: string) =>
    Object.hasOwn(labels, key) ? labels[key] : key;
  const total = key.match(/^(Expenses) · (\d+) found$/);
  if (total) return translateKey("Expenses found") + " · " + total[2];
  const amount = key.match(
    /^([₹,\d.]+)( ?)(% used|% threshold reached|% repaid|paid to date|sanctioned · all dates|recorded|months|items|due)$/,
  );
  if (amount) return amount[1] + amount[2] + translateKey(amount[3]);
  const estimate = key.match(
    /^Billed cost extrapolated from ([\d.]+)% completion\.$/,
  );
  if (estimate)
    return estimate[1] + "% പൂർത്തിയായതിന്റെ അടിസ്ഥാനത്തിൽ കണക്കാക്കിയ ചെലവ്.";
  const average = key.match(
    /^Average billing over (\d+) prior calendar months?, less this month’s bills up to the monthly average\.$/,
  );
  if (average)
    return (
      "മുൻ " +
      average[1] +
      " മാസങ്ങളിലെ ശരാശരി ബിൽ തുകയിൽ നിന്ന് ഈ മാസത്തെ ബില്ലുകൾ ശരാശരി വരെ കുറച്ച തുക."
    );
  const dates = key.match(/^(Beginning|[\d-]+) to (present|[\d-]+)$/);
  if (dates) return translateKey(dates[1]) + " – " + translateKey(dates[2]);
  if (key.includes(" · ")) {
    const parts = key.split(" · ");
    const projectHead = [
      "Site records",
      "All recorded costs",
      "All schedules use India Standard Time",
    ].includes(parts[1]);
    return parts
      .map((part, index) =>
        projectHead && index === 0 ? part : translateKey(part),
      )
      .join(" · ");
  }
  return text;
}
export function useT() {
  const language = useLanguage();
  return (text: string) => translate(text, language);
}
export function T({ text }: { text: string }) {
  const t = useT();
  return t(text);
}
