"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { IconAlert, IconArrowRight, IconCalendar, IconLoader, IconSearch } from "@/components/icons";

interface ApiErrorShape {
  message?: string;
  fieldErrors?: Record<string, string>;
}

export function ManageLookup({ slug }: { slug: string }) {
  const router = useRouter();
  const [reference, setReference] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);
    const nextErrors: Record<string, string> = {};
    if (reference.trim().length < 4) nextErrors.reference = "Enter the booking reference from your confirmation.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) nextErrors.email = "Enter the email used for the booking.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      const response = await fetch(`/api/businesses/${slug}/bookings/lookup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference, email }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok: true; reference: string; manageUrl: string }
        | { ok: false; error: ApiErrorShape }
        | null;
      if (!response.ok || !data || !data.ok) {
        if (data && !data.ok) {
          setErrors(data.error.fieldErrors ?? {});
          setMessage(data.error.message ?? "We could not find that booking.");
        } else {
          setMessage("We could not look up the booking. Please try again.");
        }
        setLoading(false);
        return;
      }
      router.push(data.manageUrl);
    } catch {
      setLoading(false);
      setMessage("We could not reach the booking service. Check your connection and try again.");
    }
  };

  return (
    <form onSubmit={submit} className="site-card mx-auto max-w-lg p-6 sm:p-8" noValidate>
      <span
        className="inline-flex h-12 w-12 items-center justify-center rounded-full text-white"
        style={{ backgroundColor: "var(--brand-primary)" }}
      >
        <IconSearch className="h-5 w-5" />
      </span>
      <h2 className="site-heading mt-5 text-[1.9rem]">Find your booking</h2>
      <p className="mt-2 text-sm leading-relaxed site-muted">
        Enter the reference from your confirmation (for example <span className="font-mono font-bold">SB-4K7M2Q</span>)
        and the email address you used, and we will take you to your private booking page.
      </p>

      {message ? (
        <div role="alert" className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#e3b7b1] bg-[#fbf0ee] px-4 py-3 text-sm font-semibold text-[#9a3a31]">
          <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      ) : null}

      <div className="mt-5">
        <label htmlFor="reference" className="site-label">
          Booking reference *
        </label>
        <input
          id="reference"
          type="text"
          value={reference}
          onChange={(event) => setReference(event.target.value.toUpperCase())}
          className="site-input font-mono tracking-[0.08em] uppercase"
          placeholder="SB-XXXXXX"
          autoComplete="off"
          maxLength={40}
          aria-invalid={Boolean(errors.reference)}
        />
        {errors.reference ? <p className="site-field-error">{errors.reference}</p> : null}
      </div>

      <div className="mt-4">
        <label htmlFor="lookupEmail" className="site-label">
          Email address *
        </label>
        <input
          id="lookupEmail"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="site-input"
          placeholder="you@example.com"
          autoComplete="email"
          maxLength={254}
          aria-invalid={Boolean(errors.email)}
        />
        {errors.email ? <p className="site-field-error">{errors.email}</p> : null}
      </div>

      <button type="submit" disabled={loading} className="site-btn site-btn-primary mt-6 w-full">
        {loading ? (
          <>
            <IconLoader className="h-4 w-4 animate-spin" /> Looking up…
          </>
        ) : (
          <>
            <IconCalendar className="h-4 w-4" /> Find my booking <IconArrowRight className="h-4 w-4" />
          </>
        )}
      </button>
      <p className="mt-4 text-xs leading-relaxed site-muted">
        Lost your reference too? Call the studio with the name and phone number used for the booking and we will help.
      </p>
    </form>
  );
}
