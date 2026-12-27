import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { getDb, nowISO } from "./db.ts";
import { getBusinessById } from "./businesses.ts";
import { mapAdminUser } from "./mappers.ts";
import { randomToken } from "./ids.ts";
import { verifyPasswordSync } from "./password.ts";
import type { AdminSession, AdminUser } from "./types.ts";

type Row = Record<string, unknown>;

export const SESSION_COOKIE = "salonflow_session";
export const SESSION_TTL_DAYS = 7;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function getSessionUserByToken(token: string): AdminUser | null {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const db = getDb();
  const now = nowISO();
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(hashToken(token), now) as Row | undefined;
  if (!row) return null;
  return mapAdminUser(row);
}

export interface SessionRecord {
  token: string;
  expiresAt: string;
  user: AdminUser;
}

export function authenticateAdmin(email: string, password: string): AdminUser | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(normalizeEmail(email)) as Row | undefined;
  if (!row) {
    // Perform a dummy verification to keep timing similar for unknown emails.
    verifyPasswordSync(password, "scrypt$16384$8$1$00$00");
    return null;
  }
  const storedHash = String(row.password_hash ?? "");
  if (!verifyPasswordSync(password, storedHash)) return null;
  return mapAdminUser(row);
}

export function createSessionForUser(user: AdminUser, now: Date = new Date()): SessionRecord {
  const db = getDb();
  const token = randomToken(32);
  const createdAt = now.toISOString();
  const expires = new Date(now.getTime() + SESSION_TTL_DAYS * 86_400_000);
  const expiresAt = expires.toISOString();
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(createdAt);
  db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)").run(
    hashToken(token),
    user.id,
    expiresAt,
    createdAt,
  );
  return { token, expiresAt, user };
}

export function destroySessionByToken(token: string | undefined | null): void {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return;
  getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const user = getSessionUserByToken(token);
  if (!user) return null;
  const business = getBusinessById(user.businessId);
  if (!business) return null;
  return { user, business };
}

export function isSecureRequest(request: Request): boolean {
  if (process.env.SALONFLOW_SECURE_COOKIES === "true") return true;
  if (process.env.SALONFLOW_SECURE_COOKIES === "false") return false;
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) return forwardedProto.split(",")[0].trim() === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

export function sessionCookieOptions(request: Request, maxAgeSeconds = SESSION_TTL_DAYS * 86_400) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isSecureRequest(request),
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export function safeAdminRedirect(value: unknown): string {
  if (typeof value !== "string") return "/admin";
  if (!value.startsWith("/admin") || value.startsWith("//") || value.includes("\\")) return "/admin";
  return value;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateStore = globalThis as unknown as { __salonflowRate?: Map<string, RateBucket> };
if (!rateStore.__salonflowRate) rateStore.__salonflowRate = new Map();

export function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  nowMs: number = Date.now(),
): { allowed: boolean; retryAfterSeconds: number; remaining: number } {
  const store = rateStore.__salonflowRate!;
  if (store.size > 5000) {
    for (const [bucketKey, bucket] of store) {
      if (bucket.resetAt <= nowMs) store.delete(bucketKey);
    }
  }
  const existing = store.get(key);
  if (!existing || existing.resetAt <= nowMs) {
    store.set(key, { count: 1, resetAt: nowMs + windowSeconds * 1000 });
    return { allowed: true, retryAfterSeconds: 0, remaining: limit - 1 };
  }
  if (existing.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - nowMs) / 1000)),
      remaining: 0,
    };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0, remaining: limit - existing.count };
}

export function clearRateLimit(key: string): void {
  rateStore.__salonflowRate?.delete(key);
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim().slice(0, 64);
  return request.headers.get("x-real-ip")?.slice(0, 64) || "local";
}
