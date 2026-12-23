import { protect } from "@/lib/auth";
import { plain } from "@/services/finance/money";
import { summary } from "@/services/finance/service";

async function handleGET() {
  try {
    return Response.json({ success: true, data: plain(await summary()) });
  } catch (error) {
    console.error(
      "Dashboard summary error",
      error instanceof Error ? error.name : "Unexpected error",
    );
    return Response.json(
      { success: false, message: "Failed to load dashboard summary" },
      { status: 500 },
    );
  }
}

export const GET = protect("VIEWER", handleGET);
