import sharp from "sharp";
import { protect, currentUser, error } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { currentProject } from "@/services/finance/service";
import {
  dateOf,
  stageFor,
  siteFailure,
  saved,
  text,
} from "@/services/site/common";

const limit = 8 * 1024 * 1024;
export const POST = protect("EDITOR", async (request: Request) => {
  try {
    const size = Number(request.headers.get("content-length"));
    if (!Number.isSafeInteger(size) || size <= 0 || size > limit + 16384)
      return error("Use a photo up to 8 MiB.", 413);
    const form = await request.formData().catch(() => null);
    const file = form?.get("photo");
    if (!form || !(file instanceof File) || !file.size || file.size > limit)
      return error("Choose a nonempty photo up to 8 MiB.");
    const project = await currentProject();
    if (!project || form.get("projectId") !== project.id)
      return error("Check the active project.");
    const projectId = project.id;
    const stageId = await stageFor(projectId, form.get("stageId"));
    const date = dateOf(form.get("date")),
      caption = text(form.get("caption"), 200);
    let image: Buffer, thumbnail: Buffer;
    try {
      const source = sharp(Buffer.from(await file.arrayBuffer()), {
        limitInputPixels: 40000000,
        failOn: "error",
      });
      const meta = await source.metadata();
      if (
        !["png", "jpeg", "webp"].includes(meta.format) ||
        file.type !== "image/" + meta.format ||
        (meta.pages ?? 1) > 1
      )
        throw Error("Invalid image");
      // Normalize orientation and strip EXIF (including GPS) before storage.
      image = await source
        .rotate()
        .resize({
          width: 2560,
          height: 2560,
          fit: "inside",
          withoutEnlargement: true,
        })
        .flatten({ background: "white" })
        .jpeg({ quality: 88 })
        .toBuffer();
      thumbnail = await sharp(image)
        .resize({
          width: 600,
          height: 450,
          fit: "inside",
          withoutEnlargement: true,
        })
        .jpeg({ quality: 80 })
        .toBuffer();
    } catch {
      return error(
        "Upload a valid JPEG, PNG or WebP photo up to 40 megapixels.",
        415,
      );
    }
    const record = await prisma.sitePhoto.create({
      data: {
        projectId,
        stageId,
        date,
        caption,
        image: new Uint8Array(image),
        thumbnail: new Uint8Array(thumbnail),
        author: (await currentUser())!.email,
      },
      select: { id: true },
    });
    return saved("photo", record);
  } catch (e) {
    return siteFailure(e);
  }
});

export const GET = protect("VIEWER", async (request: Request) => {
  const params = new URL(request.url).searchParams;
  const project = await currentProject();
  if (!project) return error("No current project.", 404);
  const thumb = params.get("thumb") === "1";
  const photo = await prisma.sitePhoto.findFirst({
    where: {
      projectId: project.id,
      id: params.get("id") ?? "",
      archivedAt: null,
    },
    select: { image: !thumb, thumbnail: thumb },
  });
  if (!photo) return error("Photo not found.", 404);
  return new Response(new Uint8Array(thumb ? photo.thumbnail : photo.image), {
    headers: {
      "Content-Type": "image/jpeg",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Content-Disposition": "inline; filename=site-photo.jpg",
    },
  });
});
