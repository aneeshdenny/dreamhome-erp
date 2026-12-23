"use client";

import { useLanguage } from "@/components/mobile/language";

export default function PageError({ retry }: { retry: () => void }) {
  const ml = useLanguage() === "ml";
  return (
    <main className="mx-auto grid w-full max-w-lg gap-4 px-6 py-20">
      <h1 className="text-2xl font-semibold">
        {ml ? "പേജ് തുറക്കാനായില്ല" : "This page couldn't load"}
      </h1>
      <p role="alert">
        {ml
          ? "വീണ്ടും ശ്രമിക്കുക. പണം നൽകിയ വിവരം വീണ്ടും രേഖപ്പെടുത്തുന്നതിന് മുമ്പ് ഇടപാട് പട്ടിക പരിശോധിക്കുക."
          : "Try loading the page again. Check the ledger before entering a payment a second time."}
      </p>
      <div className="flex flex-wrap items-center gap-5">
        <button className="action" onClick={() => retry()}>
          {ml ? "വീണ്ടും ശ്രമിക്കുക" : "Try again"}
        </button>
        <a className="underline" href="/offline.html">
          {ml ? "ഓഫ്‌ലൈൻ ഉപയോഗം" : "Offline access"}
        </a>
      </div>
    </main>
  );
}
