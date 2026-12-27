import { createPublicBooking } from "@/lib/bookings";
import { clientIp, checkRateLimit } from "@/lib/auth";
import { jsonOk, jsonError, handleApiError, readJsonObject } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const limit = checkRateLimit(`booking:${clientIp(request)}`, 12, 600);
    if (!limit.allowed) {
      const response = await jsonError(
        429,
        "RATE_LIMITED",
        "Too many booking attempts. Please wait a few minutes and try again.",
      );
      response.headers.set("Retry-After", String(limit.retryAfterSeconds));
      return response;
    }
    const body = await readJsonObject(request);
    const result = createPublicBooking(slug, body);
    return jsonOk(
      {
        booking: result.booking,
        manageToken: result.manageToken,
        manageUrl: `/b/${slug}/booking/${result.manageToken}`,
      },
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
