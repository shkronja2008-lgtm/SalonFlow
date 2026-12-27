import { requestRescheduleByToken } from "@/lib/bookings";
import { jsonOk, handleApiError, readJsonObject } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string; token: string }> }) {
  try {
    const { slug, token } = await params;
    const body = await readJsonObject(request);
    const rescheduleRequest = requestRescheduleByToken(slug, token, body);
    return jsonOk({ request: rescheduleRequest });
  } catch (error) {
    return handleApiError(error);
  }
}
