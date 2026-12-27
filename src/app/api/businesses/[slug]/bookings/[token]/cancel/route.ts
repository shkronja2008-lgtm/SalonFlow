import { cancelBookingByToken } from "@/lib/bookings";
import { jsonOk, handleApiError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, { params }: { params: Promise<{ slug: string; token: string }> }) {
  try {
    const { slug, token } = await params;
    const booking = cancelBookingByToken(slug, token);
    return jsonOk({ booking });
  } catch (error) {
    return handleApiError(error);
  }
}
