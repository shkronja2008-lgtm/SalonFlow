import { adminRescheduleBooking, updateBookingStatusAdmin } from "@/lib/bookings";
import { jsonOk, handleApiError, parseNumericId, readJsonObject, requireAdmin } from "@/lib/api";
import { cleanText } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAdmin();
    const bookingId = parseNumericId((await params).id);
    const body = await readJsonObject(request);
    const action = cleanText(body.action, 20);
    let booking;
    if (action === "reschedule") {
      booking = adminRescheduleBooking(session.user.businessId, bookingId, {
        date: body.date,
        startTime: body.startTime,
        staffId: body.staffId ?? "any",
      });
    } else {
      booking = updateBookingStatusAdmin(session.user.businessId, bookingId, action);
    }
    return jsonOk({ booking });
  } catch (error) {
    return handleApiError(error);
  }
}
