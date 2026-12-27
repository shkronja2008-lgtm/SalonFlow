import { requireAdmin, jsonOk, handleApiError, jsonError } from "@/lib/api";
import { saveUploadedMedia } from "@/lib/media";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await requireAdmin();
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return jsonError(400, "INVALID_FORM", "Invalid upload request.");
    }
    const media = await saveUploadedMedia(session.user.businessId, form.get("file"));
    return jsonOk({ media }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
