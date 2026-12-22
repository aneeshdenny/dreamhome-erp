"use client";
import { useState } from "react";
export function AccessForm({
  children,
  path,
  label,
}: {
  children?: React.ReactNode;
  path: string;
  label: string;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex flex-wrap items-center gap-3 [&_input]:border [&_input]:rounded [&_input]:p-2 [&_select]:p-2 [&_select]:border"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          const res = await fetch("/api/" + path, {
            method: children ? "POST" : "DELETE",
            headers: { "Content-Type": "application/json" },
            body: children
              ? JSON.stringify(
                  Object.fromEntries(new FormData(e.currentTarget)),
                )
              : undefined,
          });
          if (!res.ok) {
            setMessage((await res.json()).message);
            return;
          }
          if (path === "session") location.replace(children ? "/" : "/login");
          else location.reload();
        } catch {
          setMessage("Request failed. Try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      <button
        disabled={busy}
        className="rounded-lg bg-teal-800 hover:bg-teal-900 px-4 py-2 text-white disabled:opacity-50"
      >
        {busy ? "Please wait…" : label}
      </button>
      <span role="alert" className="text-red-700">
        {message}
      </span>
    </form>
  );
}
