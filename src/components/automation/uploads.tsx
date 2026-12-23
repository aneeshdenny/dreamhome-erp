"use client";
import { T, useT } from "@/components/mobile/language";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileScan, Upload } from "lucide-react";
import { Field } from "@/components/finance";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/site/controls";
import { formatCurrency } from "@/lib/formatters";
import type { Options } from "./controls";

async function post(endpoint: string, body: FormData) {
  const response = await fetch(endpoint, { method: "POST", body });
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.message || "Check the file and try again.");
  return data;
}
type Draft = {
  title: string;
  amount: string;
  date: string;
  categoryId?: string;
  raw: string;
};
const fileStyle =
  "w-full min-w-0 rounded-lg border border-dashed bg-slate-50 p-4 text-sm file:mr-3 file:font-semibold file:text-teal-800";

function Original({ file, url }: { file: File; url: string }) {
  return (
    <div className="grid gap-2">
      {file.type !== "application/pdf" && (
        <Image
          src={url}
          unoptimized
          alt="Original receipt"
          width={900}
          height={500}
          className="max-h-52 w-full rounded-lg border bg-slate-50 object-contain"
        />
      )}
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-sm font-medium text-teal-800 underline"
      >
        <T text="View original receipt" />
      </a>
    </div>
  );
}

export function Scanner({
  receipt,
  categories,
  today,
}: {
  receipt?: string;
  categories: Options;
  today: string;
}) {
  const t = useT();

  const [draft, setDraft] = useState<Draft>();
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<string>();
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();
  async function submit(data: FormData, save = false) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (receipt) data.set("id", receipt);
      if (file) data.set("receipt", file);
      if (save) data.set("action", "save");
      const response = await post("/api/scan", data);
      if (save) {
        setDraft(undefined);
        setFile(undefined);
        setPreview(undefined);
        setMessage("Unpaid expense saved with its receipt.");
        router.refresh();
      } else {
        if (file) setPreview(URL.createObjectURL(file));
        setDraft(response.data);
      }
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : "Check Expenses before retrying.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      {!draft ? (
        <form
          className="grid min-w-0 gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit(new FormData());
          }}
        >
          {!receipt && (
            <input
              aria-label={t("Receipt")}
              required
              type="file"
              accept="image/png,image/jpeg,application/pdf"
              className={fileStyle}
              disabled={busy}
              onChange={(e) => {
                setFile(e.target.files?.[0]);
                setMessage("");
              }}
            />
          )}
          <Button className="w-fit" disabled={busy || (!receipt && !file)}>
            <FileScan />
            {busy ? (
              <T text="Reading receipt…" />
            ) : receipt ? (
              "Read attached receipt"
            ) : (
              <T text="Scan receipt" />
            )}
          </Button>
        </form>
      ) : (
        <>
          {file && preview && <Original file={file} url={preview} />}
          <details open={!!receipt} className="rounded-md border p-3 text-sm">
            <summary className="cursor-pointer font-medium">
              <T text="Extracted text ·" /> {file?.name ?? "attached receipt"}
            </summary>
            <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap break-all text-xs">
              {draft.raw || "No text detected. Enter the details manually."}
            </pre>
          </details>
          {!receipt && (
            <form
              className="grid gap-4 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                void submit(new FormData(e.currentTarget), true);
              }}
            >
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950 sm:col-span-2">
                <T text="Check the receipt, especially the total, before saving. The expense will be unpaid until you add a payment." />
              </p>
              <Field
                label="Expense title"
                name="title"
                required
                maxLength={120}
                defaultValue={draft.title}
              />
              <Field
                label="Total (₹)"
                name="amount"
                required
                type="number"
                step="0.01"
                min="0.01"
                defaultValue={draft.amount}
              />
              <Select
                label="Category"
                name="categoryId"
                options={categories}
                value={draft.categoryId}
                empty="Uncategorized"
                required={false}
              />
              <Field
                label="Receipt date (saved in notes)"
                name="date"
                type="date"
                max={today}
                defaultValue={draft.date}
              />
              <Field label="Payment due" name="dueDate" type="date" />
              <Field label="Note" name="note" maxLength={1000} />
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <Button disabled={busy}>
                  {busy ? (
                    <T text="Saving…" />
                  ) : (
                    <T text="Save expense and receipt" />
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    setDraft(undefined);
                    setFile(undefined);
                    setPreview(undefined);
                    setMessage("");
                  }}
                >
                  <T text="Discard" />
                </Button>
              </div>
            </form>
          )}
        </>
      )}
      <p role="status" className="text-sm">
        <T text={message} />
      </p>
      <div className="flex gap-4 text-sm font-medium text-teal-800 underline">
        <Link href="/expenses">
          <T text="Open expenses" />
        </Link>
        {receipt && (
          <Link href="/automation">
            <T text="Scan a new file" />
          </Link>
        )}
      </div>
    </div>
  );
}

type Preview = {
  skipped: number;
  duplicates: number;
  newCount: number;
  total: string;
  sample: { date: string; description: string; amount: string }[];
};

export function BankImport({ projectId }: { projectId: string }) {
  const t = useT();

  const [preview, setPreview] = useState<Preview>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <form
      className="grid gap-4 text-sm sm:grid-cols-2"
      onChange={() => {
        setPreview(undefined);
        setMessage("");
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const form = e.currentTarget,
          body = new FormData(form);
        body.set("projectId", projectId);
        body.set("action", preview ? "import" : "preview");
        setBusy(true);
        setMessage("");
        try {
          const response = await post("/api/automation/bank", body);
          if (!preview) setPreview(response.data);
          else {
            form.reset();
            setPreview(undefined);
            setMessage(response.message);
            router.refresh();
          }
        } catch (e) {
          setMessage(
            e instanceof Error ? e.message : "Check the statement and retry.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <Field
        label="Account label"
        name="account"
        maxLength={60}
        required
        disabled={busy}
        placeholder={t("e.g. Construction account")}
      />
      <label className="grid min-w-0 gap-2 font-medium">
        <T text="Bank statement" />
        <input
          className={fileStyle}
          type="file"
          name="statement"
          disabled={busy}
          required
          accept=".csv,text/csv"
        />
      </label>
      {preview && (
        <div className="space-y-2 rounded-md bg-slate-50 p-4 sm:col-span-2">
          <p className="font-medium">
            {preview.newCount} <T text="new debits ·" />{" "}
            {formatCurrency(Number(preview.total))}
          </p>
          <p>
            {preview.duplicates} <T text="duplicates ·" /> {preview.skipped}{" "}
            <T text="credits or zero entries skipped" />
          </p>
          {preview.sample.map((row, i) => (
            <p key={i} className="flex justify-between gap-3">
              <span className="truncate">
                {row.date} · {row.description}
              </span>
              <span>{formatCurrency(Number(row.amount))}</span>
            </p>
          ))}
          {preview.newCount > 5 && (
            <p>
              <T text="Showing the first five new debits." />
            </p>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button disabled={busy || preview?.newCount === 0}>
          <Upload />
          {busy ? (
            <T text="Processing…" />
          ) : preview ? (
            "Import debits"
          ) : (
            "Preview statement"
          )}
        </Button>
        <p role="status">
          <T text={message} />
        </p>
      </div>
    </form>
  );
}
