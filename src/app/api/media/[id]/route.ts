import { getMediaById } from "@/lib/media";
import { jsonError } from "@/lib/api";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const media = getMediaById(id);
  if (!media) return jsonError(404, "NOT_FOUND", "Image not found.");
  return new Response(new Uint8Array(media.data), {
    status: 200,
    headers: {
      "Content-Type": media.mime,
      "Content-Length": String(media.data.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": `inline; filename="${media.filename.replace(/["\\\r\n]/g, "")}"`,
    },
  });
}
