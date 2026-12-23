import { T } from "@/components/mobile/language";
import { FinanceForm } from "@/components/finance-form";
import type { ReactNode } from "react";
import Link from "next/link";

export const hint = "text-sm leading-6 text-slate-600";
export const link =
  "text-sm font-medium text-teal-800 underline underline-offset-4";
export type Options = { id: string; name: string }[];
export function Action({
  projectId,
  kind,
  label,
  id,
  children,
  confirmText,
  bank,
  compact,
}: {
  projectId: string;
  kind: string;
  label: string;
  id?: string;
  children?: ReactNode;
  confirmText?: string;
  bank?: boolean;
  compact?: boolean;
}) {
  return (
    <FinanceForm
      endpoint={bank ? "/api/automation/bank" : "/api/automation"}
      label={label}
      confirmText={confirmText}
      compact={compact ?? !!id}
    >
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="kind" value={kind} />
      {id && <input type="hidden" name="id" value={id} />}
      {children}
    </FinanceForm>
  );
}

export const pageSize = 20;
export function Pager({
  url,
  page,
  count,
}: {
  url: string;
  page: number;
  count: number;
}) {
  if (count <= pageSize && page === 1) return null;
  return (
    <div className="flex items-center gap-4 text-sm">
      {page > 1 && (
        <Link className={link} href={url + "&page=" + (page - 1)}>
          <T text="Previous" />
        </Link>
      )}
      <T text="Page" /> {page} <T text="of" />{" "}
      {Math.max(1, Math.ceil(count / pageSize))}
      {page * pageSize < count && (
        <Link className={link} href={url + "&page=" + (page + 1)}>
          <T text="Next" />
        </Link>
      )}
    </div>
  );
}
