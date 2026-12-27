import { lookupBookingForCustomer } from "@/lib/bookings";
import { checkRateLimit, clientIp } from "@/lib/auth";
import { jsonOk, jsonError, handleApiError, readJsonObject } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const limit = checkRateLimit(`lookup:${clientIp(request)}`, 12, 600);
    if (!limit.allowed) {
      const response = await jsonError(429, "RATE_LIMITED", "Too many attempts. Please wait a few minutes and try again.");
      response.headers.set("Retry-After", String(limit.retryAfterSeconds));
      return response;
    }
    const body = await readJsonObject(request);
    const result = lookupBookingForCustomer(slug, body);
    return jsonOk({ reference: result.booking.reference, manageUrl: result.manageUrl });
  } catch (error) {
    return handleApiError(error);
  }
}
