import { requireAdmin, jsonOk, handleApiError, readJsonObject } from "@/lib/api";
import { saveBusinessProfile } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  try {
    const session = await requireAdmin();
    const body = await readJsonObject(request);
    const business = saveBusinessProfile(session.user.businessId, body);
    return jsonOk({ business });
  } catch (error) {
    return handleApiError(error);
  }
}
