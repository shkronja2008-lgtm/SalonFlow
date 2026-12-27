import { getBusinessBySlug } from "@/lib/businesses";
import { BookingError, getPublicAvailability } from "@/lib/bookings";
import { jsonOk, handleApiError } from "@/lib/api";
import { isValidISODate } from "@/lib/format";
import { toInt } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const business = getBusinessBySlug(slug);
    if (!business) throw new BookingError(404, "BUSINESS_NOT_FOUND", "We could not find that business.");
    const url = new URL(request.url);
    const serviceId = toInt(url.searchParams.get("serviceId"), NaN);
    if (!Number.isInteger(serviceId) || serviceId <= 0) {
      throw new BookingError(400, "VALIDATION", "Please choose a service.", {
        serviceId: "Please choose a service.",
      });
    }
    const date = url.searchParams.get("date") ?? "";
    if (!isValidISODate(date)) {
      throw new BookingError(400, "VALIDATION", "Please choose a valid date.", { date: "Please choose a valid date." });
    }
    const rawStaff = url.searchParams.get("staffId");
    let staffId: number | null = null;
    if (rawStaff && rawStaff !== "any") {
      staffId = toInt(rawStaff, NaN);
      if (!Number.isInteger(staffId) || staffId <= 0) {
        throw new BookingError(400, "INVALID_STAFF", "Please choose a valid specialist.");
      }
    }
    const availability = getPublicAvailability(business, serviceId, date, staffId);
    return jsonOk({ availability });
  } catch (error) {
    return handleApiError(error);
  }
}
