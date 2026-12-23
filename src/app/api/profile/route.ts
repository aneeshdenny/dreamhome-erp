import { currentUser, protect, error } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { avatars, themes } from "@/lib/preferences";

export const POST = protect("VIEWER", async (request: Request) => {
  const user = (await currentUser())!;
  const data = await request.json().catch(() => null);
  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    !Object.keys(data).length ||
    Object.keys(data).some(
      (k) => !["displayName", "theme", "language", "avatar"].includes(k),
    )
  )
    return error("Invalid profile");
  const { displayName, language, theme, avatar } = data;
  if (
    (displayName !== undefined &&
      (typeof displayName !== "string" ||
        displayName.length > 60 ||
        /[\u0000-\u001f]/.test(displayName))) ||
    (language !== undefined && !["en", "ml"].includes(language)) ||
    (theme !== undefined && !themes.includes(theme)) ||
    (avatar !== undefined &&
      (typeof avatar !== "string" || !Object.hasOwn(avatars, avatar)))
  )
    return error("Check your profile settings.");
  await prisma.appUser.update({
    where: { id: user.id },
    data: {
      displayName:
        displayName === undefined ? undefined : displayName.trim() || null,
      language,
      theme,
      avatar,
    },
  });
  return Response.json({ audit: "preferences" });
});
