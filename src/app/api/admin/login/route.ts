import { NextResponse, type NextRequest } from "next/server";
import {
  authenticateAdmin,
  checkRateLimit,
  clearRateLimit,
  clientIp,
  createSessionForUser,
  SESSION_COOKIE,
  SESSION_TTL_DAYS,
  sessionCookieOptions,
  safeAdminRedirect,
} from "@/lib/auth";
import { jsonError, handleApiError, readJsonObject } from "@/lib/api";
import { cleanText, isEmail } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const ip = clientIp(request);
    const ipLimit = checkRateLimit(`login-ip:${ip}`, 12, 600);
    if (!ipLimit.allowed) {
      const response = await jsonError(429, "RATE_LIMITED", "Too many sign-in attempts. Please wait a few minutes.");
      response.headers.set("Retry-After", String(ipLimit.retryAfterSeconds));
      return response;
    }
    const body = await readJsonObject(request);
    const email = cleanText(body.email, 254).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    const errors: Record<string, string> = {};
    if (!email) errors.email = "Enter your email address.";
    else if (!isEmail(email)) errors.email = "Enter a valid email address.";
    if (!password) errors.password = "Enter your password.";
    if (Object.keys(errors).length > 0) {
      return jsonError(400, "VALIDATION", "Please check the highlighted fields.", errors);
    }

    const accountLimit = checkRateLimit(`login-email:${email}`, 8, 600);
    if (!accountLimit.allowed) {
      const response = await jsonError(
        429,
        "RATE_LIMITED",
        "Too many sign-in attempts for this account. Please wait a few minutes.",
      );
      response.headers.set("Retry-After", String(accountLimit.retryAfterSeconds));
      return response;
    }

    const user = authenticateAdmin(email, password);
    if (!user) {
      return jsonError(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
    }
    clearRateLimit(`login-email:${email}`);
    const session = createSessionForUser(user);
    let redirect = safeAdminRedirect(body.redirect);
    if (redirect.startsWith("/admin/login")) redirect = "/admin";
    const response = NextResponse.json({
      ok: true,
      user: { name: user.name, email: user.email, role: user.role },
      redirect,
    });
    response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(request, SESSION_TTL_DAYS * 86_400));
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
