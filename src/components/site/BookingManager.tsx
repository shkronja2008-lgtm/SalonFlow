"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  addDaysISO,
  formatDateLong,
  formatDateTimeStamp,
  formatDateMedium,
  formatDuration,
  formatMoney,
  nowInTimeZone,
  phoneHref,
} from "@/lib/format";
import type { AvailabilitySlot, Booking, RescheduleRequest } from "@/lib/types";
import {
  IconAlert,
  IconArrowRight,
  IconCalendar,
  IconCheckCircle,
  IconClock,
  IconInfo,
  IconLoader,
  IconMail,
  IconMapPin,
  IconPhone,
  IconRepeat,
} from "@/components/icons";

interface ManagerBusiness {
  name: string;
  currency: string;
  timezone: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  mapsUrl: string;
  maxAdvanceDays: number;
  minNoticeHours: number;
}

interface BookingManagerProps {
  slug: string;
  token: string;
  business: ManagerBusiness;
  booking: Booking;
  serviceBookable: boolean;
}

type RequestStatus = RescheduleRequest["status"];

const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  open: "Awaiting salon confirmation",
  applied: "Approved — appointment updated",
  declined: "Declined — appointment unchanged",
  withdrawn: "Withdrawn",
};

interface ApiErrorShape {
  message?: string;
  code?: string;
  fieldErrors?: Record<string, string>;
}

export function BookingManager({ slug, token, business, booking: initialBooking, serviceBookable }: BookingManagerProps) {
  const base = `/b/${slug}`;
  const [booking, setBooking] = useState<Booking>(initialBooking);
  const [requests, setRequests] = useState<RescheduleRequest[]>(initialBooking.requests ?? []);
  const [today] = useState(() => nowInTimeZone(business.timezone).date);
  const maxDate = useMemo(() => addDaysISO(today, business.maxAdvanceDays), [today, business.maxAdvanceDays]);

  const openRequest = requests.find((request) => request.status === "open") ?? null;
  const isActive = booking.status === "pending" || booking.status === "confirmed";

  const [showReschedule, setShowReschedule] = useState(false);
  const [reqDate, setReqDate] = useState(openRequest?.requestedDate ?? "");
  const [reqTime, setReqTime] = useState(openRequest?.requestedTime ?? "");
  const [reqMessage, setReqMessage] = useState(openRequest?.message ?? "");
  const [reqErrors, setReqErrors] = useState<Record<string, string>>({});
  const [reqError, setReqError] = useState<string | null>(null);
  const [reqSuccess, setReqSuccess] = useState<string | null>(null);
  const [submittingRequest, setSubmittingRequest] = useState(false);

  const availabilityKey =
    showReschedule && reqDate && serviceBookable && booking.serviceId
      ? `${booking.serviceId}|${booking.staffId ?? "any"}|${reqDate}`
      : "";
  const [availabilityResult, setAvailabilityResult] = useState<{
    key: string;
    slots: AvailabilitySlot[];
    error: string | null;
  }>({ key: "", slots: [], error: null });
  const availability = useMemo(() => {
    if (!availabilityKey) return { loading: false, slots: [] as AvailabilitySlot[], error: null as string | null };
    if (availabilityResult.key === availabilityKey) {
      return { loading: false, slots: availabilityResult.slots, error: availabilityResult.error };
    }
    return { loading: true, slots: [] as AvailabilitySlot[], error: null as string | null };
  }, [availabilityKey, availabilityResult]);

  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Auto-load free slots for the chosen reschedule date (when the service still exists).
  useEffect(() => {
    if (!availabilityKey || !booking.serviceId || !reqDate) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ serviceId: String(booking.serviceId), date: reqDate });
    if (booking.staffId) params.set("staffId", String(booking.staffId));
    fetch(`/api/businesses/${slug}/availability?${params.toString()}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        const data = (await response.json().catch(() => null)) as
          | { ok: true; availability: { slots: AvailabilitySlot[]; reason?: string } }
          | { ok: false; error: ApiErrorShape }
          | null;
        if (!response.ok || !data || !data.ok) {
          setAvailabilityResult({
            key: availabilityKey,
            slots: [],
            error: "We could not load suggested times for this date. You can still enter your preferred time below.",
          });
          return;
        }
        setAvailabilityResult({ key: availabilityKey, slots: data.availability.slots, error: null });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setAvailabilityResult({
          key: availabilityKey,
          slots: [],
          error: "We could not load suggested times for this date. You can still enter your preferred time below.",
        });
      });
    return () => controller.abort();
  }, [availabilityKey, reqDate, booking.serviceId, booking.staffId, slug]);

  const submitReschedule = async (event: React.FormEvent) => {
    event.preventDefault();
    setReqError(null);
    setReqSuccess(null);
    const errors: Record<string, string> = {};
    if (!reqDate) errors.date = "Choose a preferred date.";
    else if (reqDate < today) errors.date = "Choose a date in the future.";
    else if (reqDate > maxDate) errors.date = `Choose a date within the next ${business.maxAdvanceDays} days.`;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(reqTime)) errors.time = "Choose or enter a preferred time.";
    if (reqDate && reqTime && reqDate === booking.date && reqTime === booking.startTime) {
      errors.time = "Pick a different date or time from your current appointment.";
    }
    setReqErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmittingRequest(true);
    try {
      const response = await fetch(`/api/businesses/${slug}/bookings/${token}/reschedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: reqDate, time: reqTime, message: reqMessage }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok: true; request: RescheduleRequest }
        | { ok: false; error: ApiErrorShape }
        | null;
      setSubmittingRequest(false);
      if (!response.ok || !data || !data.ok) {
        const err = data && !data.ok ? data.error : null;
        if (err?.fieldErrors) setReqErrors(err.fieldErrors);
        setReqError(err?.message || "We could not send your request. Please try again.");
        return;
      }
      const saved = data.request;
      setRequests((current) => [...current.filter((item) => item.status !== "open" && item.id !== saved.id), saved]);
      setReqSuccess(
        `Your request for ${formatDateLong(saved.requestedDate)} at ${saved.requestedTime} was sent to ${business.name}. The salon will confirm or suggest another time.`,
      );
      setShowReschedule(false);
      setReqMessage("");
    } catch {
      setSubmittingRequest(false);
      setReqError("We could not reach the booking service. Check your connection and try again.");
    }
  };

  const cancelBooking = async () => {
    setCancelling(true);
    setCancelError(null);
    try {
      const response = await fetch(`/api/businesses/${slug}/bookings/${token}/cancel`, { method: "POST" });
      const data = (await response.json().catch(() => null)) as
        | { ok: true; booking: Booking }
        | { ok: false; error: ApiErrorShape }
        | null;
      setCancelling(false);
      if (!response.ok || !data || !data.ok) {
        setCancelError(data && !data.ok && data.error.message ? data.error.message : "We could not cancel the appointment. Please call the salon.");
        return;
      }
      setBooking(data.booking);
      setRequests(data.booking.requests ?? []);
      setConfirmCancel(false);
      setShowReschedule(false);
      setNotice("Your appointment has been cancelled. We hope to see you again soon.");
    } catch {
      setCancelling(false);
      setCancelError("We could not reach the booking service. Check your connection and try again.");
    }
  };

  const openRescheduleForm = () => {
    setReqError(null);
    setReqSuccess(null);
    setReqErrors({});
    if (openRequest) {
      setReqDate(openRequest.requestedDate);
      setReqTime(openRequest.requestedTime);
      setReqMessage(openRequest.message);
    }
    setConfirmCancel(false);
    setShowReschedule((value) => !value);
  };

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1.05fr_0.95fr]">
      <div className="space-y-6">
        <div className="site-card overflow-hidden">
          <div
            className="flex flex-wrap items-center justify-between gap-3 px-6 py-5 sm:px-8"
            style={{ backgroundColor: "var(--_tint)" }}
          >
            <div>
              <p className="text-[0.66rem] font-bold tracking-[0.18em] uppercase site-muted">Booking reference</p>
              <p className="mt-1 font-mono text-[1.7rem] leading-none font-bold tracking-[0.1em]">{booking.reference}</p>
            </div>
            <span className={`admin-badge status-${booking.status} !px-3.5 !py-1.5 !text-xs`}>
              {booking.status === "pending"
                ? "Pending confirmation"
                : booking.status === "confirmed"
                  ? "Confirmed"
                  : booking.status === "completed"
                    ? "Completed"
                    : "Cancelled"}
            </span>
          </div>

          <div className="px-6 py-6 sm:px-8 sm:py-7">
            {notice ? (
              <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-[var(--_line-strong)] px-4 py-3 text-sm font-semibold" style={{ backgroundColor: "var(--_tint)" }}>
                <IconCheckCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{notice}</span>
              </div>
            ) : null}
            {booking.isDemo ? (
              <p className="mb-5 rounded-xl border border-[var(--_line)] px-4 py-2.5 text-xs font-semibold site-muted">
                This is a demo booking created for the sample salon.
              </p>
            ) : null}

            <h2 className="site-heading text-[1.9rem] sm:text-[2.2rem]">{booking.serviceName}</h2>
            <dl className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <div className="flex gap-3">
                <IconCalendar className="mt-0.5 h-4 w-4 shrink-0 opacity-65" />
                <div>
                  <dt className="text-[0.64rem] font-bold tracking-[0.16em] uppercase site-muted">Date</dt>
                  <dd className="mt-0.5 font-semibold">{formatDateLong(booking.date)}</dd>
                </div>
              </div>
              <div className="flex gap-3">
                <IconClock className="mt-0.5 h-4 w-4 shrink-0 opacity-65" />
                <div>
                  <dt className="text-[0.64rem] font-bold tracking-[0.16em] uppercase site-muted">Time</dt>
                  <dd className="mt-0.5 font-semibold">
                    {booking.startTime} – {booking.endTime}
                    <span className="ml-2 text-xs font-semibold site-muted">
                      ({formatDuration(booking.durationMinutes)})
                    </span>
                  </dd>
                </div>
              </div>
              <div>
                <dt className="text-[0.64rem] font-bold tracking-[0.16em] uppercase site-muted">Specialist</dt>
                <dd className="mt-0.5 font-semibold">{booking.staffName}</dd>
              </div>
              <div>
                <dt className="text-[0.64rem] font-bold tracking-[0.16em] uppercase site-muted">Price</dt>
                <dd className="mt-0.5 font-semibold">
                  {formatMoney(booking.priceCents, business.currency)}
                  <span className="ml-2 text-xs font-semibold site-muted">pay at the studio</span>
                </dd>
              </div>
              <div>
                <dt className="text-[0.64rem] font-bold tracking-[0.16em] uppercase site-muted">Booked for</dt>
                <dd className="mt-0.5 font-semibold">{booking.customerName}</dd>
              </div>
              <div>
                <dt className="text-[0.64rem] font-bold tracking-[0.16em] uppercase site-muted">Contact</dt>
                <dd className="mt-0.5 font-semibold break-words">
                  {booking.customerEmail}
                  <br />
                  {booking.customerPhone}
                </dd>
              </div>
              {booking.note ? (
                <div className="sm:col-span-2">
                  <dt className="text-[0.64rem] font-bold tracking-[0.16em] uppercase site-muted">Your notes</dt>
                  <dd className="mt-0.5 text-sm leading-relaxed site-muted">{booking.note}</dd>
                </div>
              ) : null}
            </dl>

            {booking.status === "cancelled" ? (
              <div className="mt-6 rounded-xl border border-[var(--_line)] px-4 py-3.5 text-sm site-muted">
                This appointment was cancelled{booking.cancelledBy === "customer" ? " by you" : ""}. You are welcome to
                book a new appointment any time.
              </div>
            ) : null}
            {booking.status === "completed" ? (
              <div className="mt-6 rounded-xl border border-[var(--_line)] px-4 py-3.5 text-sm site-muted">
                This appointment has been completed. Thank you for visiting {business.name}.
              </div>
            ) : null}
            {booking.status === "pending" ? (
              <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-[var(--_line)] px-4 py-3.5 text-sm site-muted">
                <IconInfo className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Your request is waiting for {business.name} to confirm. You can still cancel or ask for a different
                  time below.
                </span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Salon contact */}
        <div className="site-card p-6 sm:p-7">
          <p className="text-[0.66rem] font-bold tracking-[0.18em] uppercase site-muted">Visit {business.name}</p>
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex gap-2.5">
              <IconMapPin className="mt-0.5 h-4 w-4 shrink-0 opacity-65" />
              <span>
                {business.address}
                {business.city ? `, ${business.city}` : ""}
              </span>
            </li>
            {business.phone ? (
              <li className="flex gap-2.5">
                <IconPhone className="mt-0.5 h-4 w-4 shrink-0 opacity-65" />
                <a href={phoneHref(business.phone)} className="hover:underline">
                  {business.phone}
                </a>
              </li>
            ) : null}
            {business.email ? (
              <li className="flex gap-2.5">
                <IconMail className="mt-0.5 h-4 w-4 shrink-0 opacity-65" />
                <a href={`mailto:${business.email}`} className="break-all hover:underline">
                  {business.email}
                </a>
              </li>
            ) : null}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2.5">
            {business.mapsUrl ? (
              <a href={business.mapsUrl} target="_blank" rel="noopener noreferrer" className="site-btn site-btn-outline site-btn-sm">
                Open in maps
              </a>
            ) : null}
            <Link href={`${base}/book`} className="site-btn site-btn-outline site-btn-sm">
              Book another visit
            </Link>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="space-y-6">
        {reqSuccess ? (
          <div className="site-card flex items-start gap-3 p-5 sm:p-6" role="status">
            <IconCheckCircle className="mt-0.5 h-5 w-5 shrink-0" style={{ color: "var(--brand-primary)" }} />
            <div>
              <p className="font-serif text-xl leading-tight font-semibold">Request sent</p>
              <p className="mt-1.5 text-sm leading-relaxed site-muted">{reqSuccess}</p>
            </div>
          </div>
        ) : null}

        {openRequest && !reqSuccess ? (
          <div className="site-card p-5 sm:p-6" style={{ borderColor: "var(--brand-accent)" }}>
            <p className="flex items-center gap-2 text-[0.66rem] font-bold tracking-[0.16em] uppercase site-muted">
              <IconRepeat className="h-4 w-4" /> Reschedule requested
            </p>
            <p className="mt-2.5 font-serif text-[1.45rem] leading-tight font-semibold">
              {formatDateLong(openRequest.requestedDate)} at {openRequest.requestedTime}
            </p>
            <p className="mt-2 text-sm leading-relaxed site-muted">
              Awaiting confirmation from {business.name}. Your current appointment stays reserved until the salon
              approves the new time. Sent {formatDateTimeStamp(openRequest.createdAt)}.
            </p>
            {openRequest.message ? (
              <p className="mt-3 rounded-xl px-3.5 py-2.5 text-sm" style={{ backgroundColor: "var(--_tint)" }}>
                “{openRequest.message}”
              </p>
            ) : null}
          </div>
        ) : null}

        {isActive ? (
          <div className="site-card p-5 sm:p-6">
            <h2 className="site-heading text-[1.6rem]">Need to change plans?</h2>
            <p className="mt-2 text-sm leading-relaxed site-muted">
              Ask for a different date or time and the salon will confirm it, or cancel the appointment altogether.
            </p>

            {!notice ? (
              <div className="mt-5 flex flex-col gap-2.5">
                <button type="button" onClick={openRescheduleForm} className="site-btn site-btn-primary w-full">
                  <IconRepeat className="h-4 w-4" />
                  {openRequest ? (showReschedule ? "Close request form" : "Update reschedule request") : showReschedule ? "Close request form" : "Request a new time"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowReschedule(false);
                    setConfirmCancel(true);
                    setCancelError(null);
                    setReqSuccess(null);
                  }}
                  className="site-btn site-btn-outline w-full"
                >
                  Cancel appointment
                </button>
              </div>
            ) : null}

            {reqError ? (
              <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#e3b7b1] bg-[#fbf0ee] px-4 py-3 text-sm font-semibold text-[#9a3a31]">
                <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{reqError}</span>
              </div>
            ) : null}

            {confirmCancel ? (
              <div className="mt-5 rounded-2xl border border-[#e3b7b1] bg-[#fbf0ee] p-4 sm:p-5">
                <p className="flex items-center gap-2 font-serif text-xl font-semibold text-[#8f342c]">
                  <IconAlert className="h-5 w-5" /> Cancel this appointment?
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[#8f342c]">
                  This frees up your slot for other clients and cannot be undone. You would need to make a new booking
                  to visit us at this time.
                </p>
                {cancelError ? <p className="mt-2 text-sm font-bold text-[#8f342c]">{cancelError}</p> : null}
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={cancelBooking}
                    disabled={cancelling}
                    className="site-btn site-btn-primary !bg-[#9a3a31] site-btn-sm"
                  >
                    {cancelling ? "Cancelling…" : "Yes, cancel appointment"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(false)}
                    disabled={cancelling}
                    className="site-btn site-btn-outline site-btn-sm"
                  >
                    Keep my appointment
                  </button>
                </div>
              </div>
            ) : null}

            {showReschedule ? (
              <form onSubmit={submitReschedule} className="mt-6 border-t border-[var(--_line)] pt-6" noValidate>
                <h3 className="font-serif text-[1.4rem] leading-tight font-semibold">Request a new date & time</h3>
                <p className="mt-1.5 text-xs leading-relaxed site-muted">
                  First choice only — nothing changes until {business.name} confirms the new slot with you.
                </p>

                <div className="mt-5">
                  <label htmlFor="reqDate" className="site-label">
                    Preferred date *
                  </label>
                  <input
                    id="reqDate"
                    type="date"
                    min={today}
                    max={maxDate}
                    value={reqDate}
                    onChange={(event) => {
                      setReqDate(event.target.value);
                      setReqTime("");
                      setReqErrors((current) => {
                        const next = { ...current };
                        delete next.date;
                        delete next.time;
                        return next;
                      });
                    }}
                    className="site-input"
                    aria-invalid={Boolean(reqErrors.date)}
                  />
                  {reqErrors.date ? <p className="site-field-error">{reqErrors.date}</p> : null}
                </div>

                {reqDate && serviceBookable ? (
                  <div className="mt-4">
                    <p className="site-label !mb-2">
                      {booking.staffId ? `Available with ${booking.staffName}` : "Available times"}
                    </p>
                    {availability.loading ? (
                      <p className="flex items-center gap-2 text-xs font-semibold site-muted" role="status">
                        <IconLoader className="h-4 w-4 animate-spin" /> Checking availability…
                      </p>
                    ) : availability.error ? (
                      <p className="text-xs leading-relaxed site-muted">{availability.error}</p>
                    ) : availability.slots.length === 0 ? (
                      <p className="text-xs leading-relaxed site-muted">
                        No suggested times are free on this date with {booking.staffId ? booking.staffName : "the team"}.
                        You can still enter a preferred time below — the salon will confirm what is possible.
                      </p>
                    ) : (
                      <div className="grid grid-cols-4 gap-2">
                        {availability.slots.slice(0, 16).map((item) => (
                          <button
                            key={item.time}
                            type="button"
                            className="site-slot !px-1 !py-2 !text-[0.78rem]"
                            data-selected={reqTime === item.time}
                            aria-pressed={reqTime === item.time}
                            onClick={() => {
                              setReqTime(item.time);
                              setReqErrors((current) => {
                                const next = { ...current };
                                delete next.time;
                                return next;
                              });
                            }}
                          >
                            {item.time}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}

                <div className="mt-4">
                  <label htmlFor="reqTime" className="site-label">
                    Preferred time *
                  </label>
                  <input
                    id="reqTime"
                    type="time"
                    value={reqTime}
                    onChange={(event) => setReqTime(event.target.value)}
                    className="site-input"
                    aria-invalid={Boolean(reqErrors.time)}
                  />
                  {reqErrors.time ? <p className="site-field-error">{reqErrors.time}</p> : null}
                </div>

                <div className="mt-4">
                  <label htmlFor="reqMessage" className="site-label">
                    Message <span className="font-medium normal-case opacity-70">(optional)</span>
                  </label>
                  <textarea
                    id="reqMessage"
                    rows={2}
                    maxLength={400}
                    value={reqMessage}
                    onChange={(event) => setReqMessage(event.target.value)}
                    className="site-input resize-y"
                    placeholder="e.g. Something came up — would later in the afternoon work?"
                  />
                </div>

                <button type="submit" disabled={submittingRequest} className="site-btn site-btn-primary mt-5 w-full">
                  {submittingRequest ? (
                    <>
                      <IconLoader className="h-4 w-4 animate-spin" /> Sending request…
                    </>
                  ) : (
                    <>
                      Send reschedule request <IconArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
                {!serviceBookable ? (
                  <p className="mt-3 text-xs leading-relaxed site-muted">
                    This service is no longer listed online, so suggested times are unavailable — you can still send a
                    preferred date and time, or call the salon.
                  </p>
                ) : null}
              </form>
            ) : null}
          </div>
        ) : null}

        {!isActive && !notice ? (
          <div className="site-card p-5 sm:p-6">
            <h2 className="site-heading text-[1.6rem]">
              {booking.status === "cancelled" ? "Appointment cancelled" : "Thanks for visiting"}
            </h2>
            <p className="mt-2 text-sm leading-relaxed site-muted">
              {booking.status === "cancelled"
                ? "This booking is no longer active. Ready for a new visit?"
                : "This appointment is completed. Ready to book your next treatment?"}
            </p>
            <Link href={`${base}/book`} className="site-btn site-btn-primary mt-5 w-full">
              <IconCalendar className="h-4 w-4" /> Book an appointment
            </Link>
          </div>
        ) : null}

        {!isActive && notice ? (
          <div className="site-card p-5 sm:p-6">
            <h2 className="site-heading text-[1.6rem]">Changed your mind?</h2>
            <p className="mt-2 text-sm leading-relaxed site-muted">
              You can always book a new appointment online in under a minute.
            </p>
            <Link href={`${base}/book`} className="site-btn site-btn-primary mt-5 w-full">
              <IconCalendar className="h-4 w-4" /> Book a new appointment
            </Link>
          </div>
        ) : null}

        {requests.length > 0 ? (
          <div className="site-card p-5 sm:p-6">
            <h2 className="text-[0.66rem] font-bold tracking-[0.18em] uppercase site-muted">Reschedule history</h2>
            <ul className="mt-4 space-y-3">
              {[...requests]
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                .map((request) => (
                  <li key={request.id} className="rounded-xl border border-[var(--_line)] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold">
                        {formatDateMedium(request.requestedDate)} at {request.requestedTime}
                      </p>
                      <span
                        className={`admin-badge ${
                          request.status === "open"
                            ? "status-pending"
                            : request.status === "applied"
                              ? "status-confirmed"
                              : request.status === "declined"
                                ? "status-cancelled"
                                : "status-completed"
                        }`}
                      >
                        {REQUEST_STATUS_LABELS[request.status]}
                      </span>
                    </div>
                    <p className="mt-1 text-xs site-muted">Requested {formatDateTimeStamp(request.createdAt)}</p>
                    {request.message ? (
                      <p className="mt-1.5 text-xs leading-relaxed site-muted">“{request.message}”</p>
                    ) : null}
                  </li>
                ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}
