import crypto from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";

export const runtime = "nodejs";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_VIDEO_BYTES = 25 * 1024 * 1024; // 25 MB

const ALLOWED_IMAGE_EXT: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const ALLOWED_VIDEO_EXT: Record<string, string> = {
  "video/mp4": ".mp4",
  "video/webm": ".webm",
};

export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json(
        { error: "Expected multipart/form-data request." },
        { status: 400 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const isEncrypted = formData.get("encrypted") === "1";

    if (!(file instanceof Blob)) {
      return NextResponse.json(
        { error: "File payload is required." },
        { status: 400 }
      );
    }

    let extension = ".bin";
    let mediaType: "encrypted" | "image" | "video" = "encrypted";

    if (!isEncrypted) {
      const imgExt = ALLOWED_IMAGE_EXT[file.type];
      const vidExt = ALLOWED_VIDEO_EXT[file.type];
      if (imgExt) {
        if (file.size > MAX_IMAGE_BYTES) {
          return NextResponse.json(
            { error: "Image must be 5 MB or smaller." },
            { status: 413 }
          );
        }
        extension = imgExt;
        mediaType = "image";
      } else if (vidExt) {
        if (file.size > MAX_VIDEO_BYTES) {
          return NextResponse.json(
            { error: "Video must be 25 MB or smaller." },
            { status: 413 }
          );
        }
        extension = vidExt;
        mediaType = "video";
      } else {
        return NextResponse.json(
          { error: "Only PNG, JPEG, WebP, GIF, MP4, and WebM files are allowed." },
          { status: 400 }
        );
      }
    } else if (file.size > MAX_VIDEO_BYTES) {
      return NextResponse.json(
        { error: "Encrypted attachment must be 25 MB or smaller." },
        { status: 413 }
      );
    }

    const uploadsDir =
      process.env.UPLOAD_DIR?.trim() ||
      (process.env.VERCEL
        ? "/tmp/convo-uploads"
        : path.join(process.cwd(), "public", "uploads"));
    await mkdir(uploadsDir, { recursive: true });

    const filename = `${crypto.randomUUID()}${extension}`;
    const bytes = await file.arrayBuffer();
    await writeFile(
      path.join(/*turbopackIgnore: true*/ uploadsDir, filename),
      Buffer.from(bytes)
    );

    return NextResponse.json(
      { url: `/api/uploads/${filename}`, mediaType },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/upload failed:", error);
    return NextResponse.json(
      { error: "Failed to upload file." },
      { status: 500 }
    );
  }
}
