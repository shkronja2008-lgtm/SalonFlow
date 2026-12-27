import { requireAdmin, jsonOk, handleApiError, readJsonObject } from "@/lib/api";
import { createService } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await requireAdmin();
    const body = await readJsonObject(request);
    const service = createService(session.user.businessId, body);
    return jsonOk({ service }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
