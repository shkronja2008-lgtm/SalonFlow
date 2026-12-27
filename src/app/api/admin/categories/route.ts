import { requireAdmin, jsonOk, handleApiError, readJsonObject } from "@/lib/api";
import { createCategory } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await requireAdmin();
    const body = await readJsonObject(request);
    const category = createCategory(session.user.businessId, body);
    return jsonOk({ category }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
