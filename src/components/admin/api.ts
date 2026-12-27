"use client";

import { LANG_COOKIE, normalizeLang, translator, type Translate } from "@/lib/i18n";

function clientT(): Translate {
  if (typeof document === "undefined") return translator("sq");
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${LANG_COOKIE}=([^;]+)`));
  return translator(normalizeLang(match ? decodeURIComponent(match[1]) : null));
}

export interface ApiErrorShape {
  status: number;
  code?: string;
  message: string;
  fieldErrors?: Record<string, string>;
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiErrorShape };

interface RequestOptions {
  method?: string;
  body?: unknown;
  formData?: FormData;
}

export async function adminApi<T = Record<string, unknown>>(url: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
  const t = clientT();
  try {
    const init: RequestInit = { method: options.method ?? (options.body !== undefined || options.formData ? "POST" : "GET"), cache: "no-store" };
    if (options.formData) {
      init.body = options.formData;
    } else if (options.body !== undefined) {
      init.headers = { "Content-Type": "application/json" };
      init.body = JSON.stringify(options.body);
    }
    const response = await fetch(url, init);
    const data = (await response.json().catch(() => null)) as
      | ({ ok?: boolean; error?: { message?: string; code?: string; fieldErrors?: Record<string, string> } } & Record<string, unknown>)
      | null;

    if (response.status === 401 && typeof window !== "undefined" && !url.startsWith("/api/admin/login")) {
      const target = `${window.location.pathname}${window.location.search}`;
      // Full navigation clears cached admin pages after the session expires.
      window.location.replace(`/admin/login?redirect=${encodeURIComponent(target)}`);
      return {
        ok: false,
        error: { status: 401, code: "UNAUTHORIZED", message: t("Seanca juaj ka skaduar. Ju lutemi hyni përsëri.", "Your session has expired. Please sign in again.") },
      };
    }

    if (!response.ok || !data || data.ok === false) {
      const raw = data && typeof data.error === "object" && data.error ? data.error : {};
      return {
        ok: false,
        error: {
          status: response.status,
          code: raw.code,
          message: raw.message ?? t("Diçka shkoi keq. Ju lutemi provoni përsëri.", "Something went wrong. Please try again."),
          fieldErrors: raw.fieldErrors,
        },
      };
    }

    return { ok: true, data: data as T };
  } catch {
    return {
      ok: false,
      error: {
        status: 0,
        code: "NETWORK",
        message: t("Nuk arritëm të lidhemi me serverin. Kontrolloni lidhjen dhe provoni përsëri.", "Could not reach the server. Check your connection and try again."),
      },
    };
  }
}

export async function uploadImageFile(file: File): Promise<ApiResult<{ media: { id: string; url: string; mime: string; size: number; filename: string } }>> {
  const formData = new FormData();
  formData.append("file", file);
  return adminApi("/api/admin/media", { method: "POST", formData });
}
