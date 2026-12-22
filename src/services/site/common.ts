import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { day, periodOf } from "../finance/report";
import { D, InvalidEntry, failure, plain } from "../finance/money";

export type Fields = Record<string, unknown>;
export const today = () => day(new Date());
export const iso = (date: Date) => date.toISOString().slice(0, 10);
export function text(value: unknown, max = 120, required = true) {
  if (value != null && typeof value !== "string")
    throw new InvalidEntry("Enter text.");
  const s = typeof value === "string" ? value.trim() : "";
  if ((required && !s) || s.length > max)
    throw new InvalidEntry(
      "Check required fields and text length (up to " + max + " characters).",
    );
  return s;
}
export function dateOf(value: unknown, allowFuture = false) {
  if (
    typeof value !== "string" ||
    !value ||
    !periodOf({ from: value }) ||
    (!allowFuture && value > today())
  )
    throw new InvalidEntry(
      allowFuture ? "Choose a valid date." : "Choose today or an earlier date.",
    );
  return new Date(value + "T00:00:00Z");
}
export function quantity(value: unknown, allowZero = false) {
  const raw = String(value ?? "");
  if (
    !/^\d{1,12}(\.\d{1,3})?$/.test(raw) ||
    (!allowZero && new D(raw).isZero())
  )
    throw new InvalidEntry(
      "Check the quantity. Use up to three decimal places.",
    );
  return new D(raw);
}
export async function stageFor(projectId: string, value: unknown) {
  if (value == null || value === "") return null;
  const id = text(value);
  if (!(await prisma.constructionStage.findFirst({ where: { id, projectId } })))
    throw new InvalidEntry("Choose a stage in this project.");
  return id;
}
export function saved<T extends { id: string }>(kind: string, row: T) {
  return Response.json({ data: plain(row), audit: kind + " " + row.id });
}
export function siteFailure(e: unknown) {
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === "P2002")
      return Response.json(
        {
          message:
            "This entry already exists. Check names, awards and attendance dates.",
        },
        { status: 409 },
      );
    if (e.code === "P2025")
      return failure(
        new InvalidEntry(
          "Record unavailable in this project. Refresh and try again.",
        ),
      );
  }
  return failure(e);
}
