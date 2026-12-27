"use client";

import Link from "next/link";
import { useState } from "react";
import { adminApi } from "@/components/admin/api";
import { Alert, Spinner } from "@/components/admin/ui";
import { useT } from "@/components/LangProvider";
import { IconArrowRight, IconEye, IconEyeOff, IconScissors } from "@/components/icons";

interface LoginResponse {
  user: { name: string; email: string; role: string };
  redirect: string;
}

export function LoginForm({ redirectTo }: { redirectTo: string }) {
  const t = useT();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);
    const nextErrors: Record<string, string> = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()))
      nextErrors.email = t("Shkruani një adresë email të vlefshme.", "Enter a valid email address.");
    if (!password) nextErrors.password = t("Shkruani fjalëkalimin tuaj.", "Enter your password.");
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    const result = await adminApi<LoginResponse>("/api/admin/login", {
      method: "POST",
      body: { email: email.trim(), password, redirect: redirectTo },
    });
    if (!result.ok) {
      setLoading(false);
      setErrors(result.error.fieldErrors ?? {});
      setMessage(result.error.message);
      return;
    }
    // Full reload swaps the login screen for a freshly rendered admin shell.
    window.location.replace(result.data.redirect || "/admin");
  };

  return (
    <form onSubmit={submit} noValidate className="mt-8">
      {message ? (
        <Alert tone="error" className="mb-5">
          {message}
        </Alert>
      ) : null}

      <div>
        <label htmlFor="loginEmail" className="admin-label">
          {t("Adresa email", "Email address")}
        </label>
        <input
          id="loginEmail"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="admin-input"
          placeholder="you@yourbusiness.com"
          autoComplete="username"
          autoFocus
          maxLength={254}
          aria-invalid={Boolean(errors.email)}
        />
        {errors.email ? <p className="admin-field-error">{errors.email}</p> : null}
      </div>

      <div className="mt-4">
        <label htmlFor="loginPassword" className="admin-label">
          {t("Fjalëkalimi", "Password")}
        </label>
        <div className="relative">
          <input
            id="loginPassword"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="admin-input pr-11"
            placeholder={t("Fjalëkalimi juaj", "Your password")}
            autoComplete="current-password"
            maxLength={200}
            aria-invalid={Boolean(errors.password)}
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-taupe transition-colors hover:text-espresso"
            aria-label={showPassword ? t("Fshih fjalëkalimin", "Hide password") : t("Shfaq fjalëkalimin", "Show password")}
          >
            {showPassword ? <IconEyeOff className="h-4.5 w-4.5" /> : <IconEye className="h-4.5 w-4.5" />}
          </button>
        </div>
        {errors.password ? <p className="admin-field-error">{errors.password}</p> : null}
      </div>

      <button type="submit" disabled={loading} className="admin-btn admin-btn-primary mt-6 w-full !py-3 !text-sm">
        {loading ? (
          <>
            <Spinner /> {t("Duke hyrë…", "Signing in…")}
          </>
        ) : (
          <>
            {t("Hyni në panel", "Sign in to dashboard")} <IconArrowRight className="h-4 w-4" />
          </>
        )}
      </button>

      <div className="mt-6 rounded-xl border border-line bg-linen px-4 py-3 text-xs leading-relaxed text-taupe">
        <span className="flex items-start gap-2">
          <IconScissors className="mt-0.5 h-3.5 w-3.5 shrink-0 text-caramel-deep" />
          <span>
            {t(
              "Kjo hapësirë është për pronarët e bizneseve. Email-et dhe fjalëkalimet e llogarive demo gjenden në skedarin",
              "This area is for business owners. Demo account emails and passwords are listed in the project",
            )}{" "}
            <span className="font-semibold text-ink-soft">README.md</span>
            {t(
              " të projektit — ato nuk vendosen kurrë në këtë faqe.",
              " — they are never embedded in this page.",
            )}
          </span>
        </span>
      </div>

      <p className="mt-6 text-center text-xs text-taupe">
        <Link href="/" className="font-semibold text-espresso underline-offset-2 hover:underline">
          {t("← Kthehu te SalonFlow", "← Back to SalonFlow")}
        </Link>
      </p>
    </form>
  );
}
