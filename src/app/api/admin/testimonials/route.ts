import { requireAdmin, jsonOk, handleApiError, readJsonObject } from "@/lib/api";
import { createTestimonial } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await requireAdmin();
    const body = await readJsonObject(request);
    const testimonial = createTestimonial(session.user.businessId, body);
    return jsonOk({ testimonial }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
