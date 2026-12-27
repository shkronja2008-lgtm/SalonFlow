import { requireAdmin, jsonOk, handleApiError, parseNumericId, readJsonObject } from "@/lib/api";
import { deleteGalleryItem, updateGalleryItem } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAdmin();
    const id = parseNumericId((await params).id);
    const body = await readJsonObject(request);
    const item = updateGalleryItem(session.user.businessId, id, body);
    return jsonOk({ item });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAdmin();
    const id = parseNumericId((await params).id);
    deleteGalleryItem(session.user.businessId, id);
    return jsonOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
