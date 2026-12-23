"use client";
import { T, useT } from "@/components/mobile/language";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

export function FinanceForm({
  endpoint,
  label,
  children,
  multipart = false,
  compact = false,
  confirmText,
}: {
  endpoint: string;
  label: string;
  children: ReactNode;
  multipart?: boolean;
  compact?: boolean;
  confirmText?: string;
}) {
  const router = useRouter();
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <form
      data-write
      className={
        compact ? "inline-flex flex-wrap gap-2" : "grid gap-4 sm:grid-cols-2"
      }
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy || (confirmText && !window.confirm(t(confirmText)))) return;
        const form = event.currentTarget;
        const data = new FormData(form);
        setBusy(true);
        setMessage("");
        try {
          const response = await fetch(endpoint, {
            method: "POST",
            headers: multipart
              ? undefined
              : { "Content-Type": "application/json" },
            body: multipart ? data : JSON.stringify(Object.fromEntries(data)),
          });
          const result = await response.json();
          if (!response.ok) {
            setMessage(result.message || "Could not save this entry.");
            return;
          }
          if (
            !["/api/settings", "/api/planning"].includes(endpoint) &&
            !(
              endpoint === "/api/automation" &&
              ["reminders", "reports"].includes(String(data.get("kind")))
            )
          )
            form.reset();
          if (endpoint === "/api/automation") {
            const consent = form.elements.namedItem("confirm");
            if (consent instanceof HTMLInputElement) consent.checked = false;
            const address = form.elements.namedItem("reportEmail");
            if (address instanceof HTMLInputElement && !data.get("frequency"))
              address.value = "";
          }
          setMessage(result.message || "Saved.");
          router.refresh();
        } catch {
          setMessage("Could not confirm the save. Refresh before retrying.");
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button
          disabled={busy}
          variant={compact ? "outline" : "default"}
          size={compact ? "sm" : "default"}
        >
          <T text={busy ? "Saving…" : label} />
        </Button>
        <span role="status" className="text-sm">
          <T text={message} />
        </span>
      </div>
    </form>
  );
}
