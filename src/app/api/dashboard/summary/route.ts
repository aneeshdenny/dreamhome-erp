import { summary } from "@/services/finance/service";

export async function GET() {
  try {
    return Response.json({ success: true, data: await summary() });
  } catch (error) {
    console.error("Dashboard summary error", error);
    return Response.json({ success: false, message: "Failed to load dashboard summary" }, { status: 500 });
  }
}
