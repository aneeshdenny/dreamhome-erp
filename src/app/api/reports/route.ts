import {protect} from "@/lib/auth"
import { getReport, periodOf } from "@/services/finance/report";
import { excelReport, pdfReport } from "@/services/finance/export";

export const runtime = "nodejs";

async function handleGET(request: Request) {
  const query = new URL(request.url).searchParams;
  const format = query.get("format");
  const period = periodOf({
    from: query.get("from") ?? "",
    to: query.get("to") ?? "",
  });
  if (
    !period ||
    !["format", "from", "to"].every((k) => query.getAll(k).length <= 1) ||
    (format !== "pdf" && format !== "xlsx")
  ) {
    return Response.json(
      { message: "Choose PDF or Excel and a valid date range." },
      { status: 400 },
    );
  }
  const report = await getReport(period);
  const pdf = format === "pdf";
  const file = pdf ? await pdfReport(report) : await excelReport(report);
  const name =
    "dreamhome-" +
    (period.from || "start") +
    "-" +
    (period.to || "latest") +
    "." +
    format;
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": pdf
        ? "application/pdf"
        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="' + name + '"',
      "Cache-Control": "private, no-store",
    },
  });
}

export const GET=protect("VIEWER",handleGET)
