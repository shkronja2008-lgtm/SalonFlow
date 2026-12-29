import { requireAdmin, jsonOk, handleApiError, readJsonObject } from "@/lib/api";
import { createParkingLocation } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await requireAdmin();
    const body = await readJsonObject(request);
    const parking = createParkingLocation(session.user.businessId, body);
    return jsonOk({ parking }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
