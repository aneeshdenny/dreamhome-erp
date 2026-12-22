"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

export function FinanceForm({
  endpoint,
  label,
  children,
}: {
  endpoint: string;
  label: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <form
      data-write
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        const form = event.currentTarget;
        const body = Object.fromEntries(new FormData(form));
        setBusy(true);
        setMessage("");
        try {
          const response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
          const result = await response.json();
          if (!response.ok) {
            setMessage(result.message || "Could not save this entry.");
            return;
          }
          if (!["/api/settings", "/api/planning"].includes(endpoint))
            form.reset();
          setMessage("Saved.");
          router.refresh();
        } catch {
          setMessage("Could not confirm the save. Refresh before retrying.");
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      <div className="flex items-center gap-3 sm:col-span-2">
        <Button disabled={busy}>{busy ? "Saving…" : label}</Button>
        <span role="status" className="text-sm">
          {message}
        </span>
      </div>
    </form>
  );
}
