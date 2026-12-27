"use client";

import { useEffect, useMemo, useState } from "react";
import { adminApi } from "@/components/admin/api";
import { Alert, DemoBadge, Modal, Spinner, StatusBadge } from "@/components/admin/ui";
import {
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconClock,
  IconRepeat,
  IconX,
} from "@/components/icons";
import {
  formatDateLong,
  formatDateMedium,
  formatDateTimeStamp,
  formatDuration,
  formatMoney,
  phoneHref,
} from "@/lib/format";
import type { AvailabilitySlot, Booking } from "@/lib/types";

export interface StaffOption {
  id: number;
  name: string;
  isActive: boolean;
  serviceIds: number[];
}

export interface AppointmentModalProps {
  slug: string;
  currency: string;
  today: string;
  maxDate: string;
  booking: Booking;
  staff: StaffOption[];
  serviceExists: boolean;
  onClose: () => void;
  onChanged: (message: string) => void;
}

const REQUEST_STATUS_LABELS: Record<string, string> = {
  open: "Open",
  applied: "Applied",
  declined: "Declined",
  withdrawn: "Withdrawn",
};

const SOURCE_LABELS: Record<string, string> = {
  online: "Online booking",
  admin: "Added by admin",
  demo: "Demo seed",
};

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function formatTimeLabel(time: string): string {
  const [hourText, minute] = time.split(":");
  const hour = Number(hourText);
  const suffix = hour >= 12 ? "PM" : "AM";
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return `${display}:${minute} ${suffix}`;
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-linen px-3.5 py-3">
      <p className="text-[0.64rem] font-bold tracking-[0.1em] text-taupe uppercase">{label}</p>
      <div className="mt-1 text-sm leading-relaxed text-ink">{children}</div>
    </div>
  );
}

export function AppointmentModal({
  slug,
  currency,
  today,
  maxDate,
  booking,
  staff,
  serviceExists,
  onClose,
  onChanged,
}: AppointmentModalProps) {
  const [mode, setMode] = useState<"details" | "reschedule">("details");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<"reject" | "cancel" | null>(null);

  const [rDate, setRDate] = useState(() => (booking.date >= today ? booking.date : today));
  const [rStaff, setRStaff] = useState<number | "any">(() => {
    if (!booking.serviceId) return "any";
    const current = staff.find(
      (member) => member.id === booking.staffId && member.isActive && member.serviceIds.includes(booking.serviceId!),
    );
    return current ? current.id : "any";
  });
  const [rTime, setRTime] = useState("");
  const [rError, setRError] = useState<string | null>(null);
  const [rFieldErrors, setRFieldErrors] = useState<Record<string, string>>({});
  const [availabilityTick, setAvailabilityTick] = useState(0);

  const eligibleStaff = useMemo(
    () =>
      staff.filter(
        (member) =>
          booking.serviceId != null &&
          member.serviceIds.includes(booking.serviceId) &&
          (member.isActive || member.id === booking.staffId),
      ),
    [staff, booking.serviceId, booking.staffId],
  );

  const availabilityKey =
    mode === "reschedule" && serviceExists && booking.serviceId && rDate
      ? `${booking.serviceId}|${rStaff}|${rDate}|${availabilityTick}`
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

  useEffect(() => {
    if (!availabilityKey || !booking.serviceId || !rDate) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ serviceId: String(booking.serviceId), date: rDate });
    if (rStaff !== "any") params.set("staffId", String(rStaff));
    fetch(`/api/businesses/${slug}/availability?${params.toString()}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        const data = (await response.json().catch(() => null)) as
          | { ok: true; availability: { slots: AvailabilitySlot[] } }
          | { ok: false }
          | null;
        if (!response.ok || !data || !data.ok) {
          setAvailabilityResult({
            key: availabilityKey,
            slots: [],
            error: "Suggested times could not be loaded. You can still enter a time manually below.",
          });
          return;
        }
        setAvailabilityResult({ key: availabilityKey, slots: data.availability.slots, error: null });
      })
      .catch((fetchError: unknown) => {
        if (fetchError instanceof DOMException && fetchError.name === "AbortError") return;
        setAvailabilityResult({
          key: availabilityKey,
          slots: [],
          error: "Suggested times could not be loaded. You can still enter a time manually below.",
        });
      });
    return () => controller.abort();
  }, [availabilityKey, booking.serviceId, rDate, rStaff, slug]);

  const isActiveBooking = booking.status === "pending" || booking.status === "confirmed";
  const requests = booking.requests ?? [];

  const runStatus = async (action: "confirm" | "reject" | "cancel" | "complete") => {
    const messages: Record<string, string> = {
      confirm: `Confirmed ${booking.reference} for ${booking.customerName}.`,
      reject: `Rejected the request from ${booking.customerName}. The slot was released.`,
      cancel: `Cancelled ${booking.reference}. The customer’s private link now shows the cancellation.`,
      complete: `Marked ${booking.reference} as completed.`,
    };
    setBusyKey(`status-${action}`);
    setError(null);
    const result = await adminApi(`/api/admin/bookings/${booking.id}`, { method: "PATCH", body: { action } });
    setBusyKey(null);
    if (!result.ok) {
      setConfirmAction(null);
      setError(result.error.message);
      return;
    }
    onChanged(messages[action]);
  };

  const resolveRequest = async (requestId: number, action: "approve" | "decline") => {
    setBusyKey(`request-${requestId}`);
    setError(null);
    const result = await adminApi(`/api/admin/reschedule-requests/${requestId}`, {
      method: "POST",
      body: { action },
    });
    setBusyKey(null);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    onChanged(
      action === "approve"
        ? "Reschedule request approved — the appointment has been moved."
        : "Reschedule request declined. The original time is unchanged.",
    );
  };

  const saveReschedule = async (event: React.FormEvent) => {
    event.preventDefault();
    setRError(null);
    const nextErrors: Record<string, string> = {};
    if (!rDate) nextErrors.date = "Choose a new date.";
    else if (rDate < today) nextErrors.date = "Choose today or a future date.";
    else if (rDate > maxDate) nextErrors.date = "That date is beyond your booking window.";
    if (!TIME_RE.test(rTime)) nextErrors.startTime = "Choose an available time or enter HH:MM.";
    if (rDate === booking.date && rTime === booking.startTime) {
      nextErrors.startTime = "Pick a different date or time from the current appointment.";
    }
    setRFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setBusyKey("reschedule");
    const result = await adminApi(`/api/admin/bookings/${booking.id}`, {
      method: "PATCH",
      body: { action: "reschedule", date: rDate, startTime: rTime, staffId: rStaff === "any" ? "any" : rStaff },
    });
    setBusyKey(null);
    if (!result.ok) {
      setRError(result.error.message);
      setRFieldErrors(result.error.fieldErrors ?? {});
      if (result.error.code === "SLOT_UNAVAILABLE") setAvailabilityTick((tick) => tick + 1);
      return;
    }
    onChanged(`Moved ${booking.reference} to ${formatDateMedium(rDate)} at ${rTime}.`);
  };

  const closeModal = () => {
    if (busyKey !== null) return;
    onClose();
  };

  const modalTitle = mode === "reschedule" ? "Reschedule appointment" : booking.customerName;
  const modalSubtitle =
    mode === "reschedule"
      ? `${booking.serviceName} · currently ${formatDateMedium(booking.date)} at ${booking.startTime}`
      : `Reference ${booking.reference} · ${SOURCE_LABELS[booking.source] ?? booking.source}`;

  return (
    <Modal
      title={modalTitle}
      subtitle={modalSubtitle}
      onClose={closeModal}
      size="lg"
      footer={
        mode === "reschedule" ? (
          <>
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              onClick={() => {
                setMode("details");
                setRError(null);
                setRFieldErrors({});
              }}
              disabled={busyKey !== null}
            >
              Back to details
            </button>
            <button type="submit" form="reschedule-form" className="admin-btn admin-btn-primary" disabled={busyKey !== null}>
              {busyKey === "reschedule" ? <Spinner /> : <IconCheck className="h-4 w-4" />} Move appointment
            </button>
          </>
        ) : (
          <button type="button" className="admin-btn admin-btn-secondary" onClick={closeModal}>
            Close
          </button>
        )
      }
    >
      {error ? (
        <Alert tone="error" className="mb-4">
          {error}
        </Alert>
      ) : null}

      {mode === "details" ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={booking.status} />
            {booking.isDemo ? <DemoBadge /> : null}
            <span className="admin-badge bg-sand text-ink-soft">{SOURCE_LABELS[booking.source] ?? booking.source}</span>
            <span className="ml-auto font-mono text-xs font-semibold text-taupe">{booking.reference}</span>
          </div>

          {booking.isDemo ? (
            <p className="rounded-xl bg-sand px-3.5 py-2.5 text-xs leading-relaxed text-taupe">
              This is sample demo data created by the seed script — not a real customer.
            </p>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <Detail label="Service">
              <p className="font-semibold">{booking.serviceName}</p>
              <p className="text-xs text-taupe">
                {formatDuration(booking.durationMinutes)} · {formatMoney(booking.priceCents, currency)}
              </p>
            </Detail>
            <Detail label="Specialist">
              <p className="font-semibold">{booking.staffName || "First available"}</p>
            </Detail>
            <Detail label="Date">
              <p className="font-semibold">{formatDateLong(booking.date)}</p>
            </Detail>
            <Detail label="Time">
              <p className="font-semibold">
                {booking.startTime} – {booking.endTime}
              </p>
            </Detail>
            <Detail label="Customer">
              <p className="font-semibold">{booking.customerName}</p>
              <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                <a href={phoneHref(booking.customerPhone)} className="font-semibold text-espresso hover:underline">
                  {booking.customerPhone}
                </a>
                <a href={`mailto:${booking.customerEmail}`} className="break-all text-espresso hover:underline">
                  {booking.customerEmail}
                </a>
              </p>
            </Detail>
            <Detail label="Booked">
              <p className="font-semibold">{formatDateTimeStamp(booking.createdAt)}</p>
              {booking.cancelledAt ? (
                <p className="mt-0.5 text-xs text-danger">
                  Cancelled {formatDateTimeStamp(booking.cancelledAt)}
                  {booking.cancelledBy ? ` by ${booking.cancelledBy}` : ""}
                </p>
              ) : null}
            </Detail>
          </div>

          {booking.note ? (
            <div>
              <p className="admin-label">Customer note</p>
              <p className="rounded-xl border border-line bg-cream px-3.5 py-3 text-sm leading-relaxed text-ink-soft">
                “{booking.note}”
              </p>
            </div>
          ) : null}

          {requests.length > 0 ? (
            <div>
              <p className="admin-label flex items-center gap-1.5">
                <IconRepeat className="h-3.5 w-3.5" /> Reschedule requests
              </p>
              <ul className="space-y-2.5">
                {requests.map((request) => {
                  const busy = busyKey === `request-${request.id}`;
                  const badgeClass =
                    request.status === "open"
                      ? "status-pending"
                      : request.status === "applied"
                        ? "status-confirmed"
                        : request.status === "declined"
                          ? "status-cancelled"
                          : "bg-sand text-taupe";
                  return (
                    <li key={request.id} className="rounded-xl border border-line bg-linen px-3.5 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`admin-badge ${badgeClass}`}>{REQUEST_STATUS_LABELS[request.status]}</span>
                        <span className="text-sm font-bold text-ink">
                          {formatDateMedium(request.requestedDate)} at {request.requestedTime}
                        </span>
                        <span className="ml-auto text-[0.68rem] text-taupe">
                          Sent {formatDateTimeStamp(request.createdAt)}
                        </span>
                      </div>
                      {request.message ? (
                        <p className="mt-2 text-xs leading-relaxed text-ink-soft">“{request.message}”</p>
                      ) : null}
                      {request.status === "open" ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            className="admin-btn admin-btn-success admin-btn-sm"
                            disabled={busyKey !== null || !isActiveBooking}
                            onClick={() => void resolveRequest(request.id, "approve")}
                          >
                            {busy ? <Spinner className="h-3.5 w-3.5" /> : <IconCheck className="h-3.5 w-3.5" />} Approve
                            &amp; move
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn-secondary admin-btn-sm"
                            disabled={busyKey !== null}
                            onClick={() => void resolveRequest(request.id, "decline")}
                          >
                            <IconX className="h-3.5 w-3.5" /> Decline
                          </button>
                          <span className="self-center text-[0.7rem] text-taupe">
                            Approving moves the appointment if the requested time is still free.
                          </span>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          {isActiveBooking ? (
            <div className="rounded-2xl border border-line bg-linen p-4">
              <p className="text-[0.64rem] font-bold tracking-[0.1em] text-taupe uppercase">Manage appointment</p>

              {confirmAction ? (
                <div className="mt-3">
                  <Alert tone="warning">
                    {confirmAction === "cancel"
                      ? "Cancel this appointment? The time slot will be released for other customers."
                      : "Reject this pending request? It will be cancelled and the slot released."}
                  </Alert>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="admin-btn admin-btn-danger"
                      disabled={busyKey !== null}
                      onClick={() => void runStatus(confirmAction)}
                    >
                      {busyKey === `status-${confirmAction}` ? <Spinner /> : <IconX className="h-4 w-4" />}
                      {confirmAction === "cancel" ? "Yes, cancel appointment" : "Yes, reject request"}
                    </button>
                    <button
                      type="button"
                      className="admin-btn admin-btn-secondary"
                      onClick={() => setConfirmAction(null)}
                      disabled={busyKey !== null}
                    >
                      Keep it
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {booking.status === "pending" ? (
                    <>
                      <button
                        type="button"
                        className="admin-btn admin-btn-success"
                        disabled={busyKey !== null}
                        onClick={() => void runStatus("confirm")}
                      >
                        {busyKey === "status-confirm" ? <Spinner /> : <IconCheck className="h-4 w-4" />} Confirm
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn-danger"
                        disabled={busyKey !== null}
                        onClick={() => setConfirmAction("reject")}
                      >
                        <IconX className="h-4 w-4" /> Reject
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="admin-btn admin-btn-success"
                      disabled={busyKey !== null}
                      onClick={() => void runStatus("complete")}
                    >
                      {busyKey === "status-complete" ? <Spinner /> : <IconCheck className="h-4 w-4" />} Mark as completed
                    </button>
                  )}
                  <button
                    type="button"
                    className="admin-btn admin-btn-secondary"
                    disabled={busyKey !== null}
                    onClick={() => {
                      setError(null);
                      setRError(null);
                      setRFieldErrors({});
                      setMode("reschedule");
                    }}
                  >
                    <IconClock className="h-4 w-4" /> Reschedule
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn-danger"
                    disabled={busyKey !== null}
                    onClick={() => setConfirmAction("cancel")}
                  >
                    Cancel appointment
                  </button>
                </div>
              )}

              {!serviceExists ? (
                <p className="mt-3 text-[0.72rem] leading-relaxed text-taupe">
                  The original service was removed from your catalogue, so this appointment cannot be moved. You can
                  still confirm, complete or cancel it.
                </p>
              ) : null}
            </div>
          ) : booking.status === "cancelled" ? (
            <p className="text-xs leading-relaxed text-taupe">
              This appointment was cancelled{booking.cancelledBy ? ` by ${booking.cancelledBy}` : ""}. It no longer
              blocks the calendar.
            </p>
          ) : null}
        </div>
      ) : (
        <form id="reschedule-form" onSubmit={saveReschedule} noValidate className="space-y-4">
          {rError ? <Alert tone="error">{rError}</Alert> : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reschedule-date" className="admin-label">
                New date <span className="text-danger">*</span>
              </label>
              <input
                id="reschedule-date"
                type="date"
                value={rDate}
                min={today}
                max={maxDate}
                onChange={(event) => {
                  setRDate(event.target.value);
                  setRTime("");
                  setRFieldErrors((current) => ({ ...current, date: "" }));
                }}
                className="admin-input"
                aria-invalid={Boolean(rFieldErrors.date)}
              />
              {rFieldErrors.date ? <p className="admin-field-error">{rFieldErrors.date}</p> : null}
            </div>
            <div>
              <label htmlFor="reschedule-staff" className="admin-label">
                Specialist
              </label>
              <select
                id="reschedule-staff"
                value={rStaff === "any" ? "any" : String(rStaff)}
                onChange={(event) => {
                  setRStaff(event.target.value === "any" ? "any" : Number(event.target.value));
                  setRTime("");
                }}
                className="admin-input"
              >
                <option value="any">First available</option>
                {eligibleStaff.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                    {member.id === booking.staffId ? " (current)" : ""}
                    {!member.isActive ? " — inactive" : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <p className="admin-label">
              Available times {rDate ? `· ${formatDateMedium(rDate)}` : ""}
            </p>
            {availability.loading ? (
              <p className="flex items-center gap-2 rounded-xl border border-line bg-linen px-3.5 py-3 text-xs font-semibold text-taupe" role="status">
                <Spinner /> Checking live availability…
              </p>
            ) : availability.error ? (
              <p className="rounded-xl border border-line bg-linen px-3.5 py-3 text-xs leading-relaxed text-taupe">
                {availability.error}
              </p>
            ) : availability.slots.length === 0 ? (
              <p className="rounded-xl border border-line bg-linen px-3.5 py-3 text-xs leading-relaxed text-taupe">
                No free times were found for this date{rStaff !== "any" ? ` with ${staff.find((m) => m.id === rStaff)?.name ?? "this specialist"}` : ""}.
                Try another date or specialist — or enter a manual time if you are moving things around.
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {availability.slots.map((item) => (
                  <button
                    key={item.time}
                    type="button"
                    onClick={() => {
                      setRTime(item.time);
                      setRFieldErrors((current) => ({ ...current, startTime: "" }));
                    }}
                    aria-pressed={rTime === item.time}
                    className={`rounded-lg border px-2 py-2 text-xs font-bold transition-colors ${
                      rTime === item.time
                        ? "border-espresso bg-espresso text-cream"
                        : "border-line-strong bg-cream text-ink hover:border-espresso"
                    }`}
                    title={item.endTime ? `Ends ${formatTimeLabel(item.endTime)}` : undefined}
                  >
                    {item.time}
                  </button>
                ))}
              </div>
            )}
            {!availability.loading && availability.slots.length > 0 ? (
              <button
                type="button"
                className="admin-btn admin-btn-ghost admin-btn-sm mt-2 !px-1"
                onClick={() => setAvailabilityTick((tick) => tick + 1)}
              >
                <IconRepeat className="h-3.5 w-3.5" /> Refresh times
              </button>
            ) : null}
          </div>

          <div>
            <label htmlFor="reschedule-time" className="admin-label">
              Or enter a time manually
            </label>
            <input
              id="reschedule-time"
              type="time"
              value={rTime}
              onChange={(event) => {
                setRTime(event.target.value);
                setRFieldErrors((current) => ({ ...current, startTime: "" }));
              }}
              className="admin-input sm:max-w-[12rem]"
              aria-invalid={Boolean(rFieldErrors.startTime)}
            />
            {rFieldErrors.startTime ? <p className="admin-field-error">{rFieldErrors.startTime}</p> : null}
            <p className="admin-hint">
              Suggested times respect opening hours, the specialist’s schedule, breaks and existing bookings. Manual
              times are re-checked when you save. Duration stays {formatDuration(booking.durationMinutes)}.
            </p>
          </div>

          {rTime ? (
            <div className="flex items-center gap-2 rounded-xl bg-sand px-3.5 py-2.5 text-xs font-semibold text-ink-soft">
              <IconArrowRight className="h-3.5 w-3.5 text-caramel-deep" />
              Moving from {formatDateMedium(booking.date)} at {booking.startTime} to {formatDateMedium(rDate)} at{" "}
              {rTime}
            </div>
          ) : (
            <p className="flex items-center gap-2 rounded-xl bg-linen px-3.5 py-2.5 text-xs text-taupe">
              <IconAlert className="h-3.5 w-3.5 shrink-0" /> Pick a suggested time or type one in HH:MM format.
            </p>
          )}
        </form>
      )}
    </Modal>
  );
}
