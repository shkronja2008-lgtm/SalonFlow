import { requireAdmin, jsonOk, handleApiError, readJsonObject } from "@/lib/api";
import { createStaff } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await requireAdmin();
    const body = await readJsonObject(request);
    const member = createStaff(session.user.businessId, body);
    return jsonOk({ staff: member }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
