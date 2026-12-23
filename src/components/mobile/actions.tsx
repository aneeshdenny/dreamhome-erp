"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Result } from "@/lib/preferences";
import { useDevice } from "./device";
import { useT } from "./language";

type Close = { close: () => void };
export function Palette({ close, pages }: { pages: Result[] } & Close) {
  const router = useRouter();
  const t = useT();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{
    query: string;
    data: Result[];
    error?: boolean;
  }>();
  const [index, setIndex] = useState(0);
  const q = query.trim().toLowerCase();
  useEffect(() => {
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const r = await fetch("/api/search?q=" + encodeURIComponent(q), {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!r.ok) throw Error();
        const { data } = await r.json();
        if (!controller.signal.aborted) setFound({ query: q, data });
      } catch {
        if (!controller.signal.aborted)
          setFound({ query: q, data: [], error: true });
      }
    }, 160);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q]);
  const current = found?.query === q ? found : null;
  const rows = [
    ...pages.filter((p) =>
      [p.name, t(p.name)].some((s) => s.toLowerCase().includes(q)),
    ),
    ...(current?.data ?? []),
  ];
  const selected = index < rows.length ? index : 0;
  function move(delta: number) {
    if (!rows.length) return;
    const i = (selected + delta + rows.length) % rows.length;
    setIndex(i);
    document
      .getElementById("result-" + i)
      ?.scrollIntoView({ block: "nearest" });
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <DialogTitle>{t("Search everything")}</DialogTitle>
        <DialogDescription>
          {t("Use the arrow keys and Enter to open a result.")}
        </DialogDescription>
        <div className="flex items-center gap-2 rounded-lg border p-3">
          <Search size={18} />
          <input
            autoFocus
            className="min-w-0 flex-1 outline-none"
            role="combobox"
            aria-controls="search-results"
            aria-autocomplete="list"
            aria-expanded
            aria-activedescendant={
              rows.length ? "result-" + selected : undefined
            }
            aria-label={t("Search")}
            placeholder={t("Search pages, expenses, loans and people")}
            maxLength={80}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                e.preventDefault();
                move(e.key === "ArrowUp" ? -1 : 1);
              }
              if (
                e.key === "Enter" &&
                rows[selected] &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                router.push(rows[selected].href);
                close();
              }
            }}
          />
        </div>
        <div
          id="search-results"
          role="listbox"
          aria-label={t("Search")}
          className="max-h-[47dvh] overflow-y-auto"
        >
          {rows.map((row, i) => (
            <Link
              href={row.href}
              key={row.href + i}
              id={"result-" + i}
              role="option"
              aria-selected={i === selected}
              onClick={close}
              onMouseMove={() => setIndex(i)}
              className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 aria-selected:bg-teal-50 aria-selected:text-teal-900"
            >
              <span className="flex-1 break-words font-medium">
                {row.kind === "Page" ? t(row.name) : row.name}
              </span>
              <span className="text-xs text-slate-500">{t(row.kind)}</span>
              <ArrowUpRight size={16} />
            </Link>
          ))}
        </div>
        <p role="status">
          {t(
            current?.error
              ? "Search unavailable"
              : q.length >= 2 && !current
                ? "Searching…"
                : rows.length
                  ? ""
                  : "No results",
          )}
        </p>
      </DialogContent>
    </Dialog>
  );
}

export function Quick({
  owner,
  projectId,
  close,
}: { owner: string; projectId?: string } & Close) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [id] = useState(() => crypto.randomUUID());
  const t = useT();
  const { online, refresh } = useDevice();
  const router = useRouter();
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v && !busy) close();
      }}
    >
      <DialogContent>
        <DialogTitle>{t("Quick expense")}</DialogTitle>
        <DialogDescription>
          {t(
            "Creates an unpaid bill. The category is suggested from the title and note.",
          )}
        </DialogDescription>
        {!online ? (
          <a className="action" href="/offline.html">
            {t("Offline access")}
          </a>
        ) : !projectId ? (
          <p>{t("Create a project first.")}</p>
        ) : message === "Expense saved" ? (
          <div className="grid gap-4">
            <p role="status">{t(message)}</p>
            <button className="action" onClick={close}>
              {t("Close")}
            </button>
          </div>
        ) : (
          <form
            className="grid gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              const data = Object.fromEntries(new FormData(e.currentTarget));
              setBusy(true);
              try {
                const res = await fetch("/api/offline", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ ...data, owner, projectId, id }),
                });
                if (!res.ok) {
                  setMessage((await res.json()).message ?? "Unable to save");
                  return;
                }
                setMessage("Expense saved");
                refresh();
                router.refresh();
              } catch {
                setMessage("Check Expenses before retrying.");
              } finally {
                setBusy(false);
              }
            }}
          >
            <label className="grid gap-1">
              {t("Expense title")}
              <input
                className="control"
                name="title"
                autoFocus
                required
                maxLength={120}
              />
            </label>
            <label className="grid gap-1">
              {t("Amount (₹)")}
              <input
                className="control"
                type="number"
                inputMode="decimal"
                name="amount"
                step="0.01"
                min="0.01"
                max="9999999999999.99"
                required
              />
            </label>
            <label className="grid gap-1">
              {t("Note")}
              <input className="control" name="note" maxLength={500} />
            </label>
            <p role="status" className="text-red-700">
              {t(message)}
            </p>
            <button className="action" disabled={busy}>
              {t("Save expense")}
            </button>
            <Link
              href="/expenses"
              className="text-center text-teal-800 underline"
              onClick={close}
            >
              {t("Open expenses")}
            </Link>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
