import { protect } from "@/lib/auth";
import { lockProject } from "@/services/project";
import { siteFailure } from "@/services/site/common";
import { manageSiteRecord } from "@/services/site/manage";
export const POST = protect("ADMIN", async (request: Request) => {
  try {
    const body = await request.json().catch(() => null);
    const projectId = await lockProject(body?.projectId);
    return await manageSiteRecord(projectId, body);
  } catch (e) {
    return siteFailure(e);
  }
});
