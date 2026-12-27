import { resolveRescheduleRequest } from "@/lib/bookings";
import { jsonOk, jsonError, handleApiError, parseNumericId, readJsonObject, requireAdmin } from "@/lib/api";
import { cleanText } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAdmin();
    const requestId = parseNumericId((await params).id);
    const body = await readJsonObject(request);
    const action = cleanText(body.action, 20);
    if (action !== "approve" && action !== "decline") {
      return jsonError(400, "INVALID_ACTION", "Unknown reschedule request action.");
    }
    const booking = resolveRescheduleRequest(session.user.businessId, requestId, action);
    return jsonOk({ booking });
  } catch (error) {
    return handleApiError(error);
  }
}
