import { requireAdmin, jsonOk, handleApiError, readJsonObject } from "@/lib/api";
import { saveBusinessHoursAndRules } from "@/lib/admin";
import { getBusinessHours, getClosedDates } from "@/lib/businesses";

export const dynamic = "force-dynamic";

export async function PUT(request: Request) {
  try {
    const session = await requireAdmin();
    const body = await readJsonObject(request);
    const business = saveBusinessHoursAndRules(session.user.businessId, body);
    return jsonOk({
      business,
      hours: getBusinessHours(business.id),
      closedDates: getClosedDates(business.id),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
