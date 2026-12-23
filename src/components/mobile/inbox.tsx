"use client";
import Link from "next/link";
import { useState } from "react";
import { Bell, BellRing } from "lucide-react";
import { useDevice } from "./device";
import { useT } from "./language";

export function Inbox() {
  const { notices, error, refresh } = useDevice();
  const [only, setOnly] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const t = useT();
  const count = notices?.filter((n) => !n.read).length ?? 0;
  const rows = notices?.filter((n) => !only || !n.read);
  async function mark(data: object) {
    setPending(true);
    setFailed(false);
    try {
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      setFailed(!res.ok);
      refresh();
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="rounded-xl border bg-card">
      <div className="flex flex-wrap items-center gap-2 p-4 text-sm">
        {[false, true].map((flag) => (
          <button
            key={String(flag)}
            className="rounded-lg border px-3 py-2 aria-pressed:bg-teal-800 aria-pressed:text-white"
            aria-pressed={only === flag}
            onClick={() => setOnly(flag)}
          >
            {flag ? t("Unread") + " (" + count + ")" : t("All")}
          </button>
        ))}
        <button
          disabled={pending || !count}
          className="ml-auto text-teal-800 underline disabled:opacity-50"
          onClick={() => mark({ all: true })}
        >
          {t("Mark all as read")}
        </button>
      </div>
      {(error || failed) && (
        <p role="alert" className="p-4">
          <button
            onClick={() => {
              refresh();
              setFailed(false);
            }}
          >
            {t("Try again")}
          </button>
        </p>
      )}
      {!error && !rows?.length && (
        <p className="p-5">{t(rows ? "No notifications" : "Loading…")}</p>
      )}
      {rows?.map((row) => {
        const Icon = row.read ? Bell : BellRing;
        return (
          <article
            key={row.key}
            className={
              "flex flex-wrap items-center gap-3 border-t p-4 text-sm " +
              (row.read ? "" : "bg-teal-50")
            }
          >
            <Icon size={18} className="text-teal-700" />
            <Link className="min-w-40 flex-1 hover:underline" href={row.href}>
              <strong>{t(row.label)}</strong>
              <p className="mt-1 break-words text-slate-600">{row.detail}</p>
            </Link>
            <button
              className="text-teal-800 underline"
              disabled={pending}
              onClick={() => mark({ key: row.key, unread: row.read })}
            >
              {t(row.read ? "Mark as unread" : "Mark as read")}
            </button>
          </article>
        );
      })}
    </section>
  );
}
