import { currentUser, protect } from "@/lib/auth";
import { lockProject } from "@/services/project";
import { siteFailure } from "@/services/site/common";
import { saveSiteRecord } from "@/services/site/records";
export const POST = protect("EDITOR", async (request: Request) => {
  try {
    const body = await request.json().catch(() => null);
    const projectId = await lockProject(body?.projectId);
    return await saveSiteRecord(projectId, body, (await currentUser())!.email);
  } catch (e) {
    return siteFailure(e);
  }
});
