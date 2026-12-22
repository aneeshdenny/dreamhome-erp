import { plain } from "@/services/finance/money";
import { summary } from "@/services/finance/service";

export async function GET() {
  try {
    return Response.json({ success: true, data: plain(await summary()) });
  } catch (error) {
    console.error("Dashboard summary error", error);
    return Response.json({ success: false, message: "Failed to load dashboard summary" }, { status: 500 });
  }
}
