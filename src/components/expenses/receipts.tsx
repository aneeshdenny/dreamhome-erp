"use client";
import { T, useT } from "@/components/mobile/language";
import Link from "next/link";
import { useState } from "react";
import { receiptLimit } from "@/lib/tracking";
import type { Expense, Receipt } from "./types";

export function Receipts({
  expense,
  update,
}: {
  expense: Expense;
  update: (e: Expense) => void;
}) {
  const t = useT();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const files = expense.receipts ?? [];
  const url = "/api/expenses/" + expense.id + "/receipts";
  async function save(form?: HTMLFormElement, remove?: Receipt) {
    if (busy || (remove && !confirm("Archive " + remove.name + "?"))) return;
    setBusy(true);
    setError("");
    try {
      const body = form ? new FormData(form) : undefined;
      const file = body?.get("receipt");
      if (file instanceof File && file.size > receiptLimit)
        throw new Error("Maximum file size is 5 MiB.");
      const response = await fetch(remove ? url + "?file=" + remove.id : url, {
        method: remove ? "DELETE" : "POST",
        body,
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.message ?? "Could not update receipts.");
      update({
        ...expense,
        receipts: remove
          ? files.filter((r) => r.id !== remove.id)
          : [result.data, ...files],
      });
      form?.reset();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update receipts.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-2 border-t pt-4 text-sm">
      <h3 className="font-medium">
        <T text="Bills and receipts (" />
        {files.length})
      </h3>
      {files.map((file) => (
        <div key={file.id} className="flex justify-between gap-3">
          <a
            className="break-all text-teal-800 underline"
            download
            href={url + "?file=" + file.id}
          >
            {file.name} · {Math.ceil(file.size / 1024)} KB
          </a>
          <Link
            data-write
            href={"/automation?receipt=" + file.id}
            className="text-teal-800 underline"
          >
            <T text="Read receipt" />
          </Link>
          <button
            data-admin
            type="button"
            className="text-red-700"
            disabled={busy}
            onClick={() => save(undefined, file)}
          >
            <T text="Remove" />
          </button>
        </div>
      ))}
      <form
        data-write
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void save(e.currentTarget);
        }}
      >
        <input
          aria-label={t("Choose receipt")}
          className="max-w-full file:mr-2 file:rounded file:bg-zinc-100 file:p-2"
          name="receipt"
          type="file"
          required
          accept="image/png,image/jpeg,application/pdf"
        />
        <button disabled={busy} className="rounded border px-3 py-2">
          {busy ? <T text="Saving…" /> : <T text="Upload receipt" />}
        </button>
      </form>
      <p className="text-xs text-zinc-500">
        <T text="PDF, PNG or JPEG up to 5 MiB each" />
      </p>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
