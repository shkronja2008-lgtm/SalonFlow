import { getDb, nowISO } from "./db.ts";
import { BookingError } from "./bookings.ts";
import { newMediaId } from "./ids.ts";

export const MAX_MEDIA_BYTES = 4 * 1024 * 1024;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface StoredMedia {
  id: string;
  url: string;
  mime: string;
  size: number;
  filename: string;
}

type ImageKind = { mime: string; extension: string };

function detectImageKind(buffer: Buffer): ImageKind | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", extension: "jpg" };
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: "image/png", extension: "png" };
  }
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return { mime: "image/webp", extension: "webp" };
  }
  return null;
}

function sanitizeFilename(value: string, extension: string): string {
  const base = value
    .replace(/[\\/]/g, " ")
    .replace(/[^\w.\- ]+/g, "")
    .trim()
    .slice(0, 80);
  const withoutExt = base.replace(/\.[a-z0-9]{2,5}$/i, "") || "image";
  return `${withoutExt}.${extension}`;
}

export async function saveUploadedMedia(businessId: number, file: unknown): Promise<StoredMedia> {
  if (!(file instanceof File)) {
    throw new BookingError(400, "NO_FILE", "Choose an image file to upload.");
  }
  if (file.size > MAX_MEDIA_BYTES) {
    throw new BookingError(413, "FILE_TOO_LARGE", "Images must be 4 MB or smaller.");
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.length === 0) {
    throw new BookingError(400, "EMPTY_FILE", "The uploaded file is empty.");
  }
  const kind = detectImageKind(buffer);
  if (!kind) {
    throw new BookingError(415, "UNSUPPORTED_TYPE", "Only JPG, PNG and WebP images are supported.");
  }
  const id = newMediaId();
  const filename = sanitizeFilename(file.name || "image", kind.extension);
  getDb()
    .prepare(
      "INSERT INTO media (id, business_id, filename, mime, size, data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
    .run(id, businessId, filename, kind.mime, buffer.length, buffer, nowISO());
  return { id, url: `/api/media/${id}`, mime: kind.mime, size: buffer.length, filename };
}

export function getMediaById(id: string): { mime: string; filename: string; data: Uint8Array } | null {
  if (!UUID_PATTERN.test(id)) return null;
  const row = getDb().prepare("SELECT mime, filename, data FROM media WHERE id = ?").get(id) as
    | { mime: string; filename: string; data: Uint8Array }
    | undefined;
  if (!row) return null;
  return row;
}
