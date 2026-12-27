import { NextResponse } from "next/server";
import { BookingError } from "./bookings.ts";
import { getAdminSession } from "./auth.ts";
import { isRecord } from "./validation.ts";
import { getLang } from "./i18n-server.ts";
import { translateFieldErrors, translateServerMessage } from "./i18n-messages.ts";
import type { AdminSession } from "./types.ts";

export function jsonOk(data: Record<string, unknown> = {}, status = 200): NextResponse {
  return NextResponse.json({ ok: true, ...data }, { status });
}

export async function jsonError(
  status: number,
  code: string,
  message: string,
  fieldErrors?: Record<string, string>,
): Promise<NextResponse> {
  const lang = await getLang();
  return NextResponse.json(
    {
      ok: false,
      error: {
        code,
        message: translateServerMessage(message, lang),
        fieldErrors: translateFieldErrors(fieldErrors, lang),
      },
    },
    { status },
  );
}

export async function handleApiError(error: unknown): Promise<NextResponse> {
  if (error instanceof BookingError) {
    return jsonError(error.status, error.code, error.message, error.fieldErrors);
  }
  console.error("[salonflow] Unexpected API error:", error);
  return jsonError(500, "SERVER_ERROR", "Something went wrong. Please try again.");
}

export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new BookingError(400, "INVALID_JSON", "Invalid request body.");
  }
  if (!isRecord(body)) throw new BookingError(400, "INVALID_INPUT", "Invalid request body.");
  return body;
}

export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) {
    throw new BookingError(401, "UNAUTHORIZED", "Please sign in to continue.");
  }
  return session;
}

export function parseNumericId(value: string): number {
  if (!/^\d{1,12}$/.test(value)) {
    throw new BookingError(400, "INVALID_ID", "Invalid identifier.");
  }
  return Number(value);
}
