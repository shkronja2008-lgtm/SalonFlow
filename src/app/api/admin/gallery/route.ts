import { requireAdmin, jsonOk, handleApiError, readJsonObject } from "@/lib/api";
import { createGalleryItem } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await requireAdmin();
    const body = await readJsonObject(request);
    const item = createGalleryItem(session.user.businessId, body);
    return jsonOk({ item }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
