"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  addDaysISO,
  calendarWeekdays,
  dayOfWeekISO,
  formatDateLong,
  formatDateMedium,
  formatDuration,
  formatMoney,
  formatMonthYear,
  initials,
  monthMatrix,
  nowInTimeZone,
  timeToMinutes,
} from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import type { AvailabilitySlot } from "@/lib/types";
import { useLang, useT } from "@/components/LangProvider";
import {
  IconAlert,
  IconArrowRight,
  IconCalendar,
  IconCheck,
  IconCheckCircle,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconLoader,
  IconScissors,
  IconSparkles,
  IconUser,
} from "@/components/icons";

interface WizardService {
  id: number;
  name: string;
  description: string;
  priceCents: number;
  durationMinutes: number;
  imageUrl: string;
  categoryId: number;
  categoryName: string;
}

interface WizardStaff {
  id: number;
  name: string;
  role: string;
  imageUrl: string;
  serviceIds: number[];
}

interface WizardHours {
  dayOfWeek: number;
  isClosed: boolean;
  openTime: string;
  closeTime: string;
}

export interface BookingWizardProps {
  slug: string;
  business: {
    name: string;
    currency: string;
    timezone: string;
    maxAdvanceDays: number;
    minNoticeHours: number;
    autoConfirm: boolean;
    phone: string;
    address: string;
    city: string;
  };
  services: WizardService[];
  categories: { id: number; name: string }[];
  staff: WizardStaff[];
  hours: WizardHours[];
  closedDates: string[];
  initialServiceId: number | null;
  initialStaffId: number | null;
}

interface ConfirmedBooking {
  reference: string;
  status: "pending" | "confirmed" | "cancelled" | "completed";
  serviceName: string;
  staffName: string;
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  priceCents: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  isDemo: boolean;
}

interface ApiErrorShape {
  message?: string;
  code?: string;
  fieldErrors?: Record<string, string>;
}

type StaffChoice = number | "any";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function isValidPhoneClient(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 6 || trimmed.length > 30) return false;
  if (!/^[+\d\s().-]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

function formatTimeLabel(time: string, lang: Lang = "en"): string {
  if (lang === "sq") return time;
  const [hourText, minute] = time.split(":");
  const hour = Number(hourText);
  const suffix = hour >= 12 ? "PM" : "AM";
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return `${display}:${minute} ${suffix}`;
}

function slotPeriod(time: string): "morning" | "afternoon" | "evening" {
  const minutes = timeToMinutes(time);
  if (minutes < 12 * 60) return "morning";
  if (minutes < 17 * 60) return "afternoon";
  return "evening";
}

export function BookingWizard({
  slug,
  business,
  services,
  categories,
  staff,
  hours,
  closedDates,
  initialServiceId,
  initialStaffId,
}: BookingWizardProps) {
  const t = useT();
  const lang = useLang();
  const stepLabels = [
    t("Shërbimi", "Service"),
    t("Specialisti", "Specialist"),
    t("Data", "Date"),
    t("Ora", "Time"),
    t("Të dhënat", "Details"),
    t("Rishikimi", "Review"),
  ] as const;
  const base = `/b/${slug}`;
  const closedSet = useMemo(() => new Set(closedDates), [closedDates]);
  const closedDays = useMemo(() => new Set(hours.filter((entry) => entry.isClosed).map((entry) => entry.dayOfWeek)), [hours]);

  const [today] = useState(() => nowInTimeZone(business.timezone).date);
  const maxDate = useMemo(() => addDaysISO(today, business.maxAdvanceDays), [today, business.maxAdvanceDays]);

  const validInitialService = initialServiceId && services.some((service) => service.id === initialServiceId) ? initialServiceId : null;
  const [serviceId, setServiceId] = useState<number | null>(validInitialService);
  const [staffChoice, setStaffChoice] = useState<StaffChoice>(() => {
    if (!initialStaffId) return "any";
    const member = staff.find((item) => item.id === initialStaffId);
    if (!member) return "any";
    if (validInitialService && !member.serviceIds.includes(validInitialService)) return "any";
    return member.id;
  });
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<AvailabilitySlot | null>(null);
  const [details, setDetails] = useState({ customerName: "", customerPhone: "", customerEmail: "", note: "" });
  const [step, setStep] = useState(validInitialService ? 1 : 0);
  const [maxStepReached, setMaxStepReached] = useState(validInitialService ? 1 : 0);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [stepNotice, setStepNotice] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<{ booking: ConfirmedBooking; manageUrl: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const [calendarMonth, setCalendarMonth] = useState(() => ({
    year: Number(today.slice(0, 4)),
    month: Number(today.slice(5, 7)) - 1,
  }));

  const [availabilityResult, setAvailabilityResult] = useState<{
    key: string;
    slots: AvailabilitySlot[];
    reason?: string;
    error?: string;
  }>({ key: "", slots: [] });
  const [refreshTick, setRefreshTick] = useState(0);
  const topRef = useRef<HTMLDivElement>(null);

  const availabilityKey =
    !confirmation && step === 3 && serviceId && date
      ? `${serviceId}|${staffChoice === "any" ? "any" : staffChoice}|${date}|${refreshTick}`
      : "";
  const availability = useMemo(() => {
    if (!availabilityKey) {
      return { loading: false, slots: [] as AvailabilitySlot[], reason: undefined as string | undefined, error: undefined as string | undefined };
    }
    if (availabilityResult.key === availabilityKey) {
      return {
        loading: false,
        slots: availabilityResult.slots,
        reason: availabilityResult.reason,
        error: availabilityResult.error,
      };
    }
    return { loading: true, slots: [] as AvailabilitySlot[], reason: undefined as string | undefined, error: undefined as string | undefined };
  }, [availabilityKey, availabilityResult]);

  const selectedService = useMemo(
    () => services.find((service) => service.id === serviceId) ?? null,
    [services, serviceId],
  );
  const eligibleStaff = useMemo(
    () => (selectedService ? staff.filter((member) => member.serviceIds.includes(selectedService.id)) : []),
    [staff, selectedService],
  );
  const selectedStaff = useMemo(
    () => (staffChoice === "any" ? null : staff.find((member) => member.id === staffChoice) ?? null),
    [staff, staffChoice],
  );

  const categoriesWithServices = useMemo(
    () =>
      categories
        .map((category) => ({
          ...category,
          items: services.filter((service) => service.categoryId === category.id),
        }))
        .filter((category) => category.items.length > 0),
    [categories, services],
  );

  const isDateSelectable = useCallback(
    (iso: string) => {
      if (iso < today || iso > maxDate) return false;
      if (closedSet.has(iso)) return false;
      if (closedDays.has(dayOfWeekISO(iso))) return false;
      return true;
    },
    [today, maxDate, closedSet, closedDays],
  );

  const quickDates = useMemo(() => {
    const list: string[] = [];
    const limit = Math.min(business.maxAdvanceDays, 21);
    for (let offset = 0; offset <= limit && list.length < 5; offset += 1) {
      const candidate = addDaysISO(today, offset);
      if (isDateSelectable(candidate)) list.push(candidate);
    }
    return list;
  }, [today, business.maxAdvanceDays, isDateSelectable]);

  const monthMatrixData = useMemo(
    () => monthMatrix(calendarMonth.year, calendarMonth.month),
    [calendarMonth],
  );

  const minMonthIndex = Number(today.slice(0, 4)) * 12 + (Number(today.slice(5, 7)) - 1);
  const maxMonthIndex = Number(maxDate.slice(0, 4)) * 12 + (Number(maxDate.slice(5, 7)) - 1);
  const currentMonthIndex = calendarMonth.year * 12 + calendarMonth.month;

  const scrollTop = useCallback(() => {
    if (typeof window === "undefined") return;
    const node = topRef.current;
    if (!node) return;
    const top = node.getBoundingClientRect().top + window.scrollY - 96;
    window.scrollTo({ top: Math.max(top, 0), behavior: "smooth" });
  }, []);

  const goToStep = useCallback(
    (next: number) => {
      setStep(next);
      setMaxStepReached((current) => Math.max(current, next));
      setStepNotice(null);
      scrollTop();
    },
    [scrollTop],
  );

  // Fetch real availability whenever the time step has a service, date and specialist.
  useEffect(() => {
    if (!availabilityKey || !serviceId || !date) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ serviceId: String(serviceId), date });
    if (staffChoice !== "any") params.set("staffId", String(staffChoice));
    fetch(`/api/businesses/${slug}/availability?${params.toString()}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        const data = (await response.json().catch(() => null)) as
          | { ok: true; availability: { slots: AvailabilitySlot[]; reason?: string } }
          | { ok: false; error: ApiErrorShape }
          | null;
        if (!response.ok || !data || !data.ok) {
          const message =
            data && !data.ok
              ? data.error.message
              : t("Nuk arritëm të ngarkojmë oraret e lira. Ju lutemi provoni përsëri.", "We could not load available times. Please try again.");
          setAvailabilityResult({ key: availabilityKey, slots: [], error: message });
          return;
        }
        setAvailabilityResult({
          key: availabilityKey,
          slots: data.availability.slots,
          reason: data.availability.reason,
        });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setAvailabilityResult({
          key: availabilityKey,
          slots: [],
          error: t(
            "Nuk arritëm të ngarkojmë oraret e lira. Kontrolloni lidhjen dhe provoni përsëri.",
            "We could not load available times. Check your connection and try again.",
          ),
        });
      });
    return () => controller.abort();
  }, [availabilityKey, serviceId, staffChoice, date, slug, t]);

  const chooseService = (id: number) => {
    setServiceId(id);
    setSlot(null);
    setStepNotice(null);
    setFieldErrors((current) => {
      const next = { ...current };
      delete next.serviceId;
      return next;
    });
    const member = staffChoice === "any" ? null : staff.find((item) => item.id === staffChoice);
    if (member && !member.serviceIds.includes(id)) setStaffChoice("any");
  };

  const chooseStaff = (choice: StaffChoice) => {
    setStaffChoice(choice);
    setSlot(null);
    setStepNotice(null);
  };

  const chooseDate = (iso: string) => {
    setDate(iso);
    setSlot(null);
    setStepNotice(null);
    setFieldErrors((current) => {
      const next = { ...current };
      delete next.date;
      delete next.startTime;
      return next;
    });
  };

  const shiftMonth = (direction: 1 | -1) => {
    setCalendarMonth((current) => {
      const nextIndex = current.year * 12 + current.month + direction;
      if (nextIndex < minMonthIndex || nextIndex > maxMonthIndex) return current;
      return { year: Math.floor(nextIndex / 12), month: nextIndex % 12 };
    });
  };

  const validateDetails = (): boolean => {
    const errors: Record<string, string> = {};
    if (details.customerName.trim().length < 2)
      errors.customerName = t("Ju lutemi shkruani emrin dhe mbiemrin tuaj.", "Please enter your full name.");
    if (!isValidPhoneClient(details.customerPhone)) {
      errors.customerPhone = t(
        "Shkruani një numër telefoni të vlefshëm, p.sh. +383 44 123 456.",
        "Enter a valid phone number, e.g. +383 44 123 456.",
      );
    }
    if (!EMAIL_RE.test(details.customerEmail.trim()))
      errors.customerEmail = t("Shkruani një adresë email të vlefshme.", "Enter a valid email address.");
    setFieldErrors((current) => {
      const next = { ...current };
      delete next.customerName;
      delete next.customerPhone;
      delete next.customerEmail;
      for (const key of Object.keys(errors)) next[key] = errors[key];
      return next;
    });
    return Object.keys(errors).length === 0;
  };

  const goNext = () => {
    setStepNotice(null);
    setSubmitError(null);
    if (step === 0) {
      if (!serviceId || !selectedService) {
        setStepNotice(t("Ju lutemi zgjidhni një shërbim për të vazhduar.", "Please choose a service to continue."));
        return;
      }
      goToStep(1);
      return;
    }
    if (step === 1) {
      goToStep(2);
      return;
    }
    if (step === 2) {
      if (!date) {
        setStepNotice(t("Ju lutemi zgjidhni një datë për takimin tuaj.", "Please choose a date for your appointment."));
        return;
      }
      goToStep(3);
      return;
    }
    if (step === 3) {
      if (!slot) {
        setStepNotice(t("Ju lutemi zgjidhni një orar të lirë për të vazhduar.", "Please select an available time slot to continue."));
        return;
      }
      goToStep(4);
      return;
    }
    if (step === 4) {
      if (!validateDetails()) return;
      goToStep(5);
      return;
    }
    if (step === 5) {
      void submitBooking();
    }
  };

  const goBack = () => {
    if (step === 0) return;
    setStepNotice(null);
    setSubmitError(null);
    goToStep(step - 1);
  };

  const submitBooking = async () => {
    if (!selectedService || !date || !slot) return;
    if (!validateDetails()) {
      goToStep(4);
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const response = await fetch(`/api/businesses/${slug}/bookings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: selectedService.id,
          staffId: staffChoice === "any" ? "any" : staffChoice,
          date,
          startTime: slot.time,
          customerName: details.customerName,
          customerPhone: details.customerPhone,
          customerEmail: details.customerEmail,
          note: details.note,
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok: true; booking: ConfirmedBooking; manageToken: string; manageUrl: string }
        | { ok: false; error: ApiErrorShape }
        | null;
      if (response.status === 201 && data && data.ok) {
        setConfirmation({ booking: data.booking, manageUrl: data.manageUrl });
        setSubmitting(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      setSubmitting(false);
      if (!data || data.ok) {
        setSubmitError(
          t("Diçka shkoi keq gjatë rezervimit. Ju lutemi provoni përsëri.", "Something went wrong while booking. Please try again."),
        );
        return;
      }
      const { message, code, fieldErrors: serverFieldErrors } = data.error;
      if (serverFieldErrors && Object.keys(serverFieldErrors).length > 0) setFieldErrors(serverFieldErrors);
      if (code === "SLOT_UNAVAILABLE") {
        setSlot(null);
        setStep(3);
        setMaxStepReached((current) => Math.max(current, 3));
        setStepNotice(message || t("Ai orar sapo u zë. Ju lutemi zgjidhni një orar tjetër.", "That time was just taken. Please choose another slot."));
        setRefreshTick((tick) => tick + 1);
        scrollTop();
        return;
      }
      if (code === "VALIDATION" && serverFieldErrors) {
        if (serverFieldErrors.serviceId) {
          setStep(0);
          setStepNotice(serverFieldErrors.serviceId);
        } else if (serverFieldErrors.staffId) {
          setStep(1);
          setStepNotice(serverFieldErrors.staffId);
        } else if (serverFieldErrors.date) {
          setStep(2);
          setStepNotice(serverFieldErrors.date);
        } else if (serverFieldErrors.startTime) {
          setStep(3);
          setStepNotice(serverFieldErrors.startTime);
        } else {
          setStep(4);
          setStepNotice(t("Ju lutemi kontrolloni të dhënat e shënuara më poshtë.", "Please review the highlighted details below."));
        }
        scrollTop();
        return;
      }
      setSubmitError(
        message || t("Diçka shkoi keq gjatë rezervimit. Ju lutemi provoni përsëri.", "Something went wrong while booking. Please try again."),
      );
    } catch {
      setSubmitting(false);
      setSubmitError(
        t(
          "Nuk arritëm të lidhemi me shërbimin e rezervimeve. Kontrolloni lidhjen dhe provoni përsëri.",
          "We could not reach the booking service. Check your connection and try again.",
        ),
      );
    }
  };

  const resetWizard = () => {
    setConfirmation(null);
    setServiceId(null);
    setStaffChoice("any");
    setDate(null);
    setSlot(null);
    setDetails({ customerName: "", customerPhone: "", customerEmail: "", note: "" });
    setFieldErrors({});
    setStepNotice(null);
    setSubmitError(null);
    setStep(0);
    setMaxStepReached(0);
    setCopied(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const copyManageLink = async () => {
    if (!confirmation) return;
    const url = `${window.location.origin}${confirmation.manageUrl}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const staffLabel = selectedStaff ? selectedStaff.name : t("Specialisti i parë i lirë", "First available specialist");

  // -------------------------------------------------------------------------
  // Confirmation screen
  // -------------------------------------------------------------------------
  if (confirmation) {
    const { booking, manageUrl } = confirmation;
    const confirmed = booking.status === "confirmed";
    return (
      <div ref={topRef} className="site-card mx-auto max-w-3xl overflow-hidden">
        <div
          className="flex flex-col items-center px-6 py-10 text-center text-white sm:px-10"
          style={{ backgroundColor: "var(--brand-primary)" }}
        >
          <span
            className="flex h-16 w-16 items-center justify-center rounded-full text-white"
            style={{ backgroundColor: "var(--brand-accent)" }}
          >
            <IconCheck className="h-8 w-8" />
          </span>
          <p className="mt-5 text-[0.68rem] font-bold tracking-[0.22em] uppercase" style={{ color: "var(--brand-accent)" }}>
            {confirmed ? t("Takimi u konfirmua", "Appointment confirmed") : t("Kërkesa u pranua", "Request received")}
          </p>
          <h2 className="mt-2 font-serif text-[2.2rem] leading-tight font-semibold sm:text-[2.7rem]">
            {confirmed ? t("Rezervimi u krye!", "You are booked in!") : t("Faleminderit — pothuajse gati!", "Thank you — almost there!")}
          </h2>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/85">
            {confirmed
              ? t(
                  `Takimi juaj në ${business.name} është konfirmuar. Do të kënaqemi t’ju shohim.`,
                  `Your appointment at ${business.name} is confirmed. We look forward to seeing you.`,
                )
              : t(
                  `${business.name} do ta shqyrtojë kërkesën tuaj dhe do ta konfirmojë së shpejti. Ju lutemi mbani referencën pranë.`,
                  `${business.name} will review your request and confirm it shortly. Please keep your reference handy.`,
                )}
          </p>
          <div className="mt-6 rounded-2xl border border-white/20 bg-white/10 px-5 py-3">
            <p className="text-[0.64rem] font-bold tracking-[0.18em] uppercase text-white/70">{t("Referenca e rezervimit", "Booking reference")}</p>
            <p className="mt-1 font-mono text-2xl font-bold tracking-[0.12em]">{booking.reference}</p>
          </div>
        </div>

        <div className="px-6 py-8 sm:px-10">
          {booking.isDemo ? (
            <p className="mb-5 rounded-xl border border-[var(--_line)] px-4 py-2.5 text-xs font-semibold site-muted">
              {t("Ky është një rezervim demo i krijuar për sallonin shembull.", "This is a demo booking created for the sample salon.")}
            </p>
          ) : null}
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <div>
              <dt className="text-[0.66rem] font-bold tracking-[0.16em] uppercase site-muted">{t("Shërbimi", "Service")}</dt>
              <dd className="mt-1 font-semibold">{booking.serviceName}</dd>
            </div>
            <div>
              <dt className="text-[0.66rem] font-bold tracking-[0.16em] uppercase site-muted">{t("Specialisti", "Specialist")}</dt>
              <dd className="mt-1 font-semibold">{booking.staffName}</dd>
            </div>
            <div>
              <dt className="text-[0.66rem] font-bold tracking-[0.16em] uppercase site-muted">{t("Data", "Date")}</dt>
              <dd className="mt-1 font-semibold">{formatDateLong(booking.date, lang)}</dd>
            </div>
            <div>
              <dt className="text-[0.66rem] font-bold tracking-[0.16em] uppercase site-muted">{t("Ora", "Time")}</dt>
              <dd className="mt-1 font-semibold">
                {formatTimeLabel(booking.startTime, lang)} – {formatTimeLabel(booking.endTime, lang)}
                <span className="ml-2 text-xs font-semibold site-muted">({formatDuration(booking.durationMinutes, lang)})</span>
              </dd>
            </div>
            <div>
              <dt className="text-[0.66rem] font-bold tracking-[0.16em] uppercase site-muted">{t("Çmimi", "Price")}</dt>
              <dd className="mt-1 font-semibold">
                {formatMoney(booking.priceCents, business.currency, lang)}
                <span className="ml-2 text-xs font-semibold site-muted">{t("pagesa në studio", "pay at the studio")}</span>
              </dd>
            </div>
            <div>
              <dt className="text-[0.66rem] font-bold tracking-[0.16em] uppercase site-muted">{t("Statusi", "Status")}</dt>
              <dd className="mt-1">
                <span className={confirmed ? "admin-badge status-confirmed" : "admin-badge status-pending"}>
                  {confirmed ? t("Konfirmuar", "Confirmed") : t("Në pritje të konfirmimit", "Pending confirmation")}
                </span>
              </dd>
            </div>
          </dl>

          <div
            className="mt-7 rounded-2xl border p-4 sm:p-5"
            style={{ borderColor: "var(--_line-strong)", backgroundColor: "var(--_tint)" }}
          >
            <p className="flex items-start gap-2.5 text-sm leading-relaxed">
              <IconCheckCircle className="mt-0.5 h-5 w-5 shrink-0" style={{ color: "var(--brand-primary)" }} />
              <span>
                <strong className="font-bold">{t("Ruani lidhjen tuaj private të menaxhimit.", "Save your private management link.")}</strong>{" "}
                {t(
                  "Përdoreni për të parë këtë takim, për ta anuluar ose për të kërkuar një datë ose orar tjetër. Për privatësi, kushdo që e ka lidhjen mund ta menaxhojë rezervimin, prandaj mbajeni vetëm për vete.",
                  "Use it to view this appointment, cancel, or request a different date or time. For privacy, anyone with the link can manage the booking, so keep it to yourself.",
                )}
              </span>
            </p>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link href={manageUrl} className="site-btn site-btn-primary">
              {t("Menaxho rezervimin tim", "Manage my booking")}
              <IconArrowRight className="h-4 w-4" />
            </Link>
            <button type="button" onClick={copyManageLink} className="site-btn site-btn-outline">
              {copied ? (
                <>
                  <IconCheck className="h-4 w-4" /> {t("Lidhja u kopjua", "Link copied")}
                </>
              ) : (
                t("Kopjo lidhjen e menaxhimit", "Copy management link")
              )}
            </button>
            <button type="button" onClick={resetWizard} className="site-btn site-btn-outline">
              {t("Rezervo një takim tjetër", "Book another appointment")}
            </button>
          </div>
          <p className="mt-5 text-xs leading-relaxed site-muted">
            {t("Duhet të ndryshoni diçka menjëherë? Telefononi", "Need to change something right away? Call")}{" "}
            {business.phone ? (
              <a href={`tel:${business.phone.replace(/\s+/g, "")}`} className="site-link">
                {business.phone}
              </a>
            ) : (
              business.name
            )}{" "}
            {t("dhe përmendni referencën", "and mention your reference")} <strong>{booking.reference}</strong>.{" "}
            {t("Këtë rezervim mund ta gjeni më vonë edhe te", "You can also find this booking later via")}{" "}
            <Link href={`${base}/manage`} className="site-link">
              {t("Menaxho rezervimin", "Manage a booking")}
            </Link>
            .
          </p>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Wizard
  // -------------------------------------------------------------------------
  const groupedSlots = (["morning", "afternoon", "evening"] as const)
    .map((period) => ({ period, items: availability.slots.filter((item) => slotPeriod(item.time) === period) }))
    .filter((group) => group.items.length > 0);

  const emptyReasonMessage = (() => {
    // Runs on every render, including the first (date still null) — only format a real date.
    const dayLabel = date ? formatDateMedium(date, lang) : t("këtë datë", "this date");
    switch (availability.reason) {
      case "closed":
        return t("Studioja është e mbyllur në këtë datë. Ju lutemi zgjidhni një ditë tjetër.", "The studio is closed on this date. Please pick another day.");
      case "past":
        return t("Kjo datë ka kaluar. Ju lutemi zgjidhni një ditë tjetër.", "This date is in the past. Please pick another day.");
      case "too_far":
        return t(
          `Rezervimet hapen deri në ${business.maxAdvanceDays} ditë përpara. Ju lutemi zgjidhni një datë më të hershme.`,
          `Bookings open up to ${business.maxAdvanceDays} days ahead. Please pick an earlier date.`,
        );
      case "unavailable":
        return selectedStaff
          ? t(
              `${selectedStaff.name} nuk ofrohet për këtë shërbim në këtë datë. Provoni një datë ose specialist tjetër.`,
              `${selectedStaff.name} is not available for this service on this date. Try another date or specialist.`,
            )
          : t(
              "Asnjë specialist nuk ofrohet për këtë shërbim në këtë datë. Ju lutemi provoni një ditë tjetër.",
              "No specialist is available for this service on this date. Please try another day.",
            );
      default:
        return selectedStaff
          ? t(
              `${selectedStaff.name} nuk ka orare të lira më ${dayLabel}. Provoni një ditë tjetër ose zgjidhni “I pari i lirë”.`,
              `${selectedStaff.name} has no free times on ${dayLabel}. Try another day or choose “First available”.`,
            )
          : t(`Nuk ka orare të lira të mbetura më ${dayLabel}. Provoni një ditë tjetër.`, `No free times left on ${dayLabel}. Try another day.`);
    }
  })();

  return (
    <div ref={topRef} className="grid items-start gap-8 lg:grid-cols-[1fr_20rem]">
      <div className="site-card overflow-hidden">
        {/* Stepper */}
        <div className="border-b border-[var(--_line)] px-5 py-5 sm:px-7">
          <p className="text-[0.68rem] font-bold tracking-[0.18em] uppercase site-muted">
            {t("Hapi", "Step")} {step + 1} {t("nga", "of")} {stepLabels.length} · {stepLabels[step]}
          </p>
          <ol className="mt-3 flex items-center" aria-label={t("Progresi i rezervimit", "Booking progress")}>
            {stepLabels.map((label, index) => {
              const done = index < step;
              const current = index === step;
              const reachable = index < step && index <= maxStepReached;
              return (
                <li key={label} className={`flex items-center ${index < stepLabels.length - 1 ? "flex-1" : ""}`}>
                  <button
                    type="button"
                    disabled={!reachable}
                    onClick={() => reachable && goToStep(index)}
                    className="flex shrink-0 items-center gap-2"
                    aria-current={current ? "step" : undefined}
                    aria-label={`${t("Hapi", "Step")} ${index + 1}: ${label}${done ? ` (${t("përfunduar", "completed")})` : ""}`}
                  >
                    <span
                      className="site-step-dot"
                      style={
                        current
                          ? { backgroundColor: "var(--brand-primary)", borderColor: "var(--brand-primary)", color: "#fff" }
                          : done
                            ? { backgroundColor: "var(--brand-accent)", borderColor: "var(--brand-accent)", color: "var(--brand-text)" }
                            : undefined
                      }
                    >
                      {done ? <IconCheck className="h-3.5 w-3.5" /> : index + 1}
                    </span>
                    <span
                      className={`hidden text-xs font-bold sm:inline ${current ? "" : "site-muted"}`}
                      style={current ? { color: "var(--brand-primary)" } : undefined}
                    >
                      {label}
                    </span>
                  </button>
                  {index < stepLabels.length - 1 ? (
                    <span
                      aria-hidden="true"
                      className="mx-2 h-px flex-1 sm:mx-3"
                      style={{ backgroundColor: done ? "var(--brand-accent)" : "var(--_line-strong)" }}
                    />
                  ) : null}
                </li>
              );
            })}
          </ol>
        </div>

        <div className="px-5 py-6 sm:px-7 sm:py-8">
          {stepNotice ? (
            <div
              role="alert"
              className="mb-6 flex items-start gap-2.5 rounded-xl border border-[#e3b7b1] px-4 py-3 text-sm font-semibold text-[#9a3a31]"
              style={{ backgroundColor: "#fbf0ee" }}
            >
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{stepNotice}</span>
            </div>
          ) : null}

          {/* Step 0 — Service */}
          {step === 0 ? (
            <div>
              <h2 className="site-heading text-[1.8rem] sm:text-[2.1rem]">{t("Çfarë dëshironi të rezervoni?", "What would you like to book?")}</h2>
              <p className="mt-2 text-sm site-muted">
                {t("Zgjidhni një shërbim. Kohëzgjatja i shtohet orarit automatikisht.", "Choose one service. Duration is added to the time automatically.")}
              </p>
              {fieldErrors.serviceId ? <p className="site-field-error">{fieldErrors.serviceId}</p> : null}
              <div className="mt-6 space-y-8">
                {categoriesWithServices.map((category) => (
                  <fieldset key={category.id}>
                    <legend className="text-[0.7rem] font-bold tracking-[0.16em] uppercase site-muted">
                      {category.name}
                    </legend>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {category.items.map((service) => {
                        const selected = serviceId === service.id;
                        return (
                          <label
                            key={service.id}
                            className="relative flex cursor-pointer gap-3.5 rounded-2xl border p-3.5 transition-colors"
                            style={{
                              borderColor: selected ? "var(--brand-primary)" : "var(--_line)",
                              backgroundColor: selected ? "var(--_tint)" : "var(--brand-surface)",
                              boxShadow: selected ? "0 0 0 1px var(--brand-primary)" : undefined,
                            }}
                          >
                            <input
                              type="radio"
                              name="service"
                              className="sr-only"
                              checked={selected}
                              onChange={() => chooseService(service.id)}
                            />
                            {service.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={service.imageUrl}
                                alt=""
                                className="h-[4.5rem] w-[4.5rem] shrink-0 rounded-xl object-cover"
                              />
                            ) : (
                              <span
                                className="flex h-[4.5rem] w-[4.5rem] shrink-0 items-center justify-center rounded-xl"
                                style={{ backgroundColor: "var(--_tint-strong)" }}
                              >
                                <IconSparkles className="h-5 w-5 opacity-60" />
                              </span>
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="flex items-start justify-between gap-2">
                                <span className="font-serif text-[1.2rem] leading-tight font-semibold">{service.name}</span>
                                <span
                                  className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border"
                                  style={{
                                    borderColor: selected ? "var(--brand-primary)" : "var(--_line-strong)",
                                    backgroundColor: selected ? "var(--brand-primary)" : "transparent",
                                    color: "#fff",
                                  }}
                                  aria-hidden="true"
                                >
                                  {selected ? <IconCheck className="h-3 w-3" /> : null}
                                </span>
                              </span>
                              <span className="mt-1 line-clamp-2 block text-xs leading-relaxed site-muted">
                                {service.description}
                              </span>
                              <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold">
                                <span>{formatMoney(service.priceCents, business.currency, lang)}</span>
                                <span className="inline-flex items-center gap-1 font-semibold site-muted">
                                  <IconClock className="h-3.5 w-3.5" />
                                  {formatDuration(service.durationMinutes, lang)}
                                </span>
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}
              </div>
            </div>
          ) : null}

          {/* Step 1 — Specialist */}
          {step === 1 && selectedService ? (
            <div>
              <h2 className="site-heading text-[1.8rem] sm:text-[2.1rem]">{t("Kë dëshironi të shihni?", "Who would you like to see?")}</h2>
              <p className="mt-2 text-sm site-muted">
                {t("Zgjidhni një specialist për", "Pick a specialist for")} <strong>{selectedService.name}</strong>
                {t(", ose lërini ne t’ju çojmë te eksperti i parë i lirë.", ", or let us match you with the first available expert.")}
              </p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <label
                  className="relative flex cursor-pointer items-center gap-4 rounded-2xl border p-4 transition-colors"
                  style={{
                    borderColor: staffChoice === "any" ? "var(--brand-primary)" : "var(--_line)",
                    backgroundColor: staffChoice === "any" ? "var(--_tint)" : "var(--brand-surface)",
                    boxShadow: staffChoice === "any" ? "0 0 0 1px var(--brand-primary)" : undefined,
                  }}
                >
                  <input
                    type="radio"
                    name="staff"
                    className="sr-only"
                    checked={staffChoice === "any"}
                    onChange={() => chooseStaff("any")}
                  />
                  <span
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full"
                    style={{ backgroundColor: "var(--_tint-strong)" }}
                  >
                    <IconSparkles className="h-6 w-6" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-serif text-[1.25rem] leading-tight font-semibold">{t("I pari i lirë", "First available")}</span>
                    <span className="mt-1 block text-xs leading-relaxed site-muted">
                      {t("Më shumë orare — caktojmë specialistin më të mirë të lirë.", "More time options — we assign the best available specialist.")}
                    </span>
                  </span>
                  <SelectionDot selected={staffChoice === "any"} />
                </label>

                {eligibleStaff.map((member) => {
                  const selected = staffChoice === member.id;
                  return (
                    <label
                      key={member.id}
                      className="relative flex cursor-pointer items-center gap-4 rounded-2xl border p-4 transition-colors"
                      style={{
                        borderColor: selected ? "var(--brand-primary)" : "var(--_line)",
                        backgroundColor: selected ? "var(--_tint)" : "var(--brand-surface)",
                        boxShadow: selected ? "0 0 0 1px var(--brand-primary)" : undefined,
                      }}
                    >
                      <input
                        type="radio"
                        name="staff"
                        className="sr-only"
                        checked={selected}
                        onChange={() => chooseStaff(member.id)}
                      />
                      {member.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={member.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover" />
                      ) : (
                        <span
                          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full font-serif text-lg font-semibold"
                          style={{ backgroundColor: "var(--_tint-strong)" }}
                        >
                          {initials(member.name)}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block font-serif text-[1.25rem] leading-tight font-semibold">{member.name}</span>
                        {member.role ? <span className="mt-1 block text-xs site-muted">{member.role}</span> : null}
                      </span>
                      <SelectionDot selected={selected} />
                    </label>
                  );
                })}
              </div>
              {eligibleStaff.length === 0 ? (
                <p className="mt-4 rounded-xl border border-[var(--_line)] px-4 py-3 text-sm site-muted">
                  {t(
                    "Asnjë specialist nuk është caktuar aktualisht për këtë shërbim. Ju lutemi zgjidhni një shërbim tjetër ose telefononi sallonin.",
                    "No specialist is currently assigned to this service. Please choose another service or call the salon.",
                  )}
                </p>
              ) : null}
              {fieldErrors.staffId ? <p className="site-field-error mt-3">{fieldErrors.staffId}</p> : null}
            </div>
          ) : null}

          {/* Step 2 — Date */}
          {step === 2 && selectedService ? (
            <div>
              <h2 className="site-heading text-[1.8rem] sm:text-[2.1rem]">{t("Zgjidhni një datë", "Pick a date")}</h2>
              <p className="mt-2 text-sm site-muted">
                {t(
                  `Mund të rezervoni deri në ${business.maxAdvanceDays} ditë përpara. Ditët e mbyllura zbehen automatikisht.`,
                  `You can book up to ${business.maxAdvanceDays} days ahead. Closed days are greyed out automatically.`,
                )}
              </p>

              {quickDates.length > 0 ? (
                <div className="mt-5">
                  <p className="text-[0.68rem] font-bold tracking-[0.16em] uppercase site-muted">{t("Ditët e ardhshme të lira", "Next available days")}</p>
                  <div className="no-scrollbar mt-2.5 flex gap-2 overflow-x-auto pb-1">
                    {quickDates.map((iso) => {
                      const selected = date === iso;
                      return (
                        <button
                          key={iso}
                          type="button"
                          onClick={() => {
                            chooseDate(iso);
                            setCalendarMonth({ year: Number(iso.slice(0, 4)), month: Number(iso.slice(5, 7)) - 1 });
                          }}
                          className="site-btn site-btn-sm shrink-0"
                          style={
                            selected
                              ? { backgroundColor: "var(--brand-primary)", color: "#fff" }
                              : { borderColor: "var(--_line-strong)", color: "var(--brand-text)" }
                          }
                          aria-pressed={selected}
                        >
                          {formatDateMedium(iso, lang)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div className="mt-6 rounded-2xl border border-[var(--_line)] p-4 sm:p-5" style={{ backgroundColor: "var(--brand-surface)" }}>
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => shiftMonth(-1)}
                    disabled={currentMonthIndex <= minMonthIndex}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--_line-strong)] disabled:opacity-35"
                    aria-label={t("Muaji i kaluar", "Previous month")}
                  >
                    <IconChevronLeft className="h-4 w-4" />
                  </button>
                  <p className="font-serif text-xl font-semibold" aria-live="polite">
                    {formatMonthYear(calendarMonth.year, calendarMonth.month, lang)}
                  </p>
                  <button
                    type="button"
                    onClick={() => shiftMonth(1)}
                    disabled={currentMonthIndex >= maxMonthIndex}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--_line-strong)] disabled:opacity-35"
                    aria-label={t("Muaji tjetër", "Next month")}
                  >
                    <IconChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-7 gap-1 text-center">
                  {calendarWeekdays(lang).map((day) => (
                    <span key={day} className="py-1 text-[0.66rem] font-bold tracking-[0.08em] uppercase site-muted">
                      {day.slice(0, 2)}
                    </span>
                  ))}
                  {monthMatrixData.flat().map((iso, index) => {
                    const inMonth = iso.slice(0, 7) === `${calendarMonth.year}-${String(calendarMonth.month + 1).padStart(2, "0")}`;
                    if (!inMonth) return <span key={`${iso}-${index}`} className="h-11" aria-hidden="true" />;
                    const selectable = isDateSelectable(iso);
                    const selected = date === iso;
                    const isToday = iso === today;
                    const closed = closedSet.has(iso) || closedDays.has(dayOfWeekISO(iso));
                    const label = `${formatDateLong(iso, lang)}${closed ? `, ${t("mbyllur", "closed")}` : ""}`;
                    return (
                      <button
                        key={iso}
                        type="button"
                        disabled={!selectable}
                        onClick={() => chooseDate(iso)}
                        aria-label={label}
                        aria-pressed={selected}
                        className="relative flex h-11 items-center justify-center rounded-xl text-sm font-semibold transition-colors disabled:cursor-not-allowed"
                        style={
                          selected
                            ? { backgroundColor: "var(--brand-primary)", color: "#fff" }
                            : selectable
                              ? { color: "var(--brand-text)" }
                              : { color: "var(--brand-muted)", opacity: 0.45 }
                        }
                      >
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-full ${selectable && !selected ? "hover:bg-[var(--_tint-strong)]" : ""}`}
                          style={
                            isToday && !selected
                              ? { boxShadow: "inset 0 0 0 1px var(--brand-primary)" }
                              : undefined
                          }
                        >
                          {Number(iso.slice(8, 10))}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--_line)] pt-3.5 text-xs site-muted">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full" style={{ boxShadow: "inset 0 0 0 1px var(--brand-primary)" }} />
                    {t("Sot", "Today")}
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: "var(--brand-primary)" }} />
                    {t("Zgjedhur", "Selected")}
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full opacity-40" style={{ backgroundColor: "var(--brand-muted)" }} />
                    {t("I padisponueshëm / i mbyllur", "Unavailable / closed")}
                  </span>
                </div>
              </div>
              {fieldErrors.date ? <p className="site-field-error mt-3">{fieldErrors.date}</p> : null}
            </div>
          ) : null}

          {/* Step 3 — Time */}
          {step === 3 && selectedService && date ? (
            <div>
              <h2 className="site-heading text-[1.8rem] sm:text-[2.1rem]">{t("Zgjidhni një orar", "Choose a time")}</h2>
              <p className="mt-2 text-sm site-muted">
                {formatDateLong(date, lang)} · {selectedService.name} · {formatDuration(selectedService.durationMinutes, lang)}
                {selectedStaff
                  ? ` ${t("me", "with")} ${selectedStaff.name}`
                  : ` ${t("me specialistin e parë të lirë", "with first available specialist")}`}
              </p>

              {availability.loading ? (
                <div className="mt-8 flex flex-col items-center py-10 text-center" role="status" aria-live="polite">
                  <IconLoader className="h-7 w-7 animate-spin" />
                  <p className="mt-3 text-sm font-semibold site-muted">{t("Duke kontrolluar disponueshmërinë në kohë reale…", "Checking live availability…")}</p>
                </div>
              ) : availability.error ? (
                <div className="mt-6 rounded-2xl border border-[#e3b7b1] bg-[#fbf0ee] px-5 py-6 text-center">
                  <p className="text-sm font-semibold text-[#9a3a31]">{availability.error}</p>
                  <button
                    type="button"
                    onClick={() => setRefreshTick((tick) => tick + 1)}
                    className="site-btn site-btn-outline site-btn-sm mt-4"
                  >
                    {t("Provo përsëri", "Try again")}
                  </button>
                </div>
              ) : availability.slots.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-[var(--_line)] px-5 py-9 text-center" style={{ backgroundColor: "var(--brand-surface)" }}>
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full" style={{ backgroundColor: "var(--_tint-strong)" }}>
                    <IconCalendar className="h-5 w-5" />
                  </span>
                  <p className="mt-3 text-sm font-semibold">{emptyReasonMessage}</p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    <button type="button" onClick={() => goToStep(2)} className="site-btn site-btn-primary site-btn-sm">
                      {t("Zgjidhni një datë tjetër", "Choose another date")}
                    </button>
                    {selectedStaff ? (
                      <button type="button" onClick={() => chooseStaff("any")} className="site-btn site-btn-outline site-btn-sm">
                        {t("Provo të parin e lirë", "Try first available")}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setRefreshTick((tick) => tick + 1)}
                      className="site-btn site-btn-outline site-btn-sm"
                    >
                      {t("Rifresko oraret", "Refresh times")}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-6 space-y-6">
                  {groupedSlots.map((group) => (
                    <div key={group.period}>
                      <p className="text-[0.68rem] font-bold tracking-[0.16em] uppercase site-muted">
                        {group.period === "morning"
                          ? t("Paradite", "Morning")
                          : group.period === "afternoon"
                            ? t("Pasdite", "Afternoon")
                            : t("Mbrëmje", "Evening")}
                      </p>
                      <div className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {group.items.map((item) => {
                          const selected = slot?.time === item.time;
                          return (
                            <button
                              key={item.time}
                              type="button"
                              onClick={() => {
                                setSlot(item);
                                setStepNotice(null);
                                setFieldErrors((current) => {
                                  const next = { ...current };
                                  delete next.startTime;
                                  return next;
                                });
                              }}
                              className="site-slot"
                              data-selected={selected}
                              aria-pressed={selected}
                            >
                              {item.time}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--_line)] pt-4 text-xs site-muted">
                    <span>
                      {availability.slots.length}{" "}
                      {availability.slots.length === 1
                        ? t("orar i lirë", "time available")
                        : t("orare të lira", "times available")}{" "}
                      · {t("oraret rifreskohen në kohë reale", "slots refresh in real time")}
                    </span>
                    <button
                      type="button"
                      onClick={() => setRefreshTick((tick) => tick + 1)}
                      className="font-bold underline underline-offset-2 hover:opacity-75"
                    >
                      {t("Rifresko", "Refresh")}
                    </button>
                  </div>
                </div>
              )}
              {fieldErrors.startTime ? <p className="site-field-error mt-3">{fieldErrors.startTime}</p> : null}
            </div>
          ) : null}

          {/* Step 4 — Details */}
          {step === 4 && selectedService ? (
            <div>
              <h2 className="site-heading text-[1.8rem] sm:text-[2.1rem]">{t("Të dhënat tuaja", "Your details")}</h2>
              <p className="mt-2 text-sm site-muted">
                {t(
                  "Këto të dhëna i përdorim vetëm për të menaxhuar takimin tuaj. Nuk nevojitet llogari dhe as pagesë online.",
                  "We only use these to manage your appointment. No account needed and no payment online.",
                )}
              </p>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="customerName" className="site-label">
                    {t("Emri dhe mbiemri *", "Full name *")}
                  </label>
                  <input
                    id="customerName"
                    type="text"
                    autoComplete="name"
                    value={details.customerName}
                    onChange={(event) => setDetails((current) => ({ ...current, customerName: event.target.value }))}
                    className="site-input"
                    placeholder={t("p.sh. Sara Dema", "e.g. Sara Dema")}
                    aria-invalid={Boolean(fieldErrors.customerName)}
                    maxLength={100}
                  />
                  {fieldErrors.customerName ? <p className="site-field-error">{fieldErrors.customerName}</p> : null}
                </div>
                <div>
                  <label htmlFor="customerPhone" className="site-label">
                    {t("Numri i telefonit *", "Phone number *")}
                  </label>
                  <input
                    id="customerPhone"
                    type="tel"
                    autoComplete="tel"
                    value={details.customerPhone}
                    onChange={(event) => setDetails((current) => ({ ...current, customerPhone: event.target.value }))}
                    className="site-input"
                    placeholder="+383 44 123 456"
                    aria-invalid={Boolean(fieldErrors.customerPhone)}
                    maxLength={30}
                  />
                  {fieldErrors.customerPhone ? <p className="site-field-error">{fieldErrors.customerPhone}</p> : null}
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="customerEmail" className="site-label">
                    {t("Adresa email *", "Email address *")}
                  </label>
                  <input
                    id="customerEmail"
                    type="email"
                    autoComplete="email"
                    value={details.customerEmail}
                    onChange={(event) => setDetails((current) => ({ ...current, customerEmail: event.target.value }))}
                    className="site-input"
                    placeholder="you@example.com"
                    aria-invalid={Boolean(fieldErrors.customerEmail)}
                    maxLength={254}
                  />
                  {fieldErrors.customerEmail ? <p className="site-field-error">{fieldErrors.customerEmail}</p> : null}
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="note" className="site-label">
                    {t("Shënime për ekipin", "Notes for the team")}{" "}
                    <span className="font-medium normal-case opacity-70">{t("(opsionale)", "(optional)")}</span>
                  </label>
                  <textarea
                    id="note"
                    rows={3}
                    value={details.note}
                    onChange={(event) => setDetails((current) => ({ ...current, note: event.target.value }))}
                    className="site-input resize-y"
                    placeholder={t(
                      "Frymëzim, alergji, ngjyra të preferuara, çdo gjë që duhet të dimë…",
                      "Inspiration, allergies, preferred colours, anything we should know…",
                    )}
                    maxLength={500}
                  />
                  <p className="mt-1.5 text-right text-[0.7rem] site-muted">{details.note.length}/500</p>
                </div>
              </div>
            </div>
          ) : null}

          {/* Step 5 — Review */}
          {step === 5 && selectedService && date && slot ? (
            <div>
              <h2 className="site-heading text-[1.8rem] sm:text-[2.1rem]">{t("Rishikoni dhe konfirmoni", "Review & confirm")}</h2>
              <p className="mt-2 text-sm site-muted">
                {t(
                  "Ju lutemi kontrolloni të dhënat më poshtë. Mund të ktheheni mbrapa për të ndryshuar çdo gjë para konfirmimit.",
                  "Please check the details below. You can go back to change anything before confirming.",
                )}
              </p>
              {submitError ? (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#e3b7b1] bg-[#fbf0ee] px-4 py-3 text-sm font-semibold text-[#9a3a31]"
                >
                  <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              ) : null}

              <div className="mt-6 overflow-hidden rounded-2xl border border-[var(--_line)]">
                <div className="flex items-center gap-4 p-4 sm:p-5" style={{ backgroundColor: "var(--_tint)" }}>
                  {selectedService.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={selectedService.imageUrl} alt="" className="h-16 w-16 rounded-xl object-cover" />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.64rem] font-bold tracking-[0.16em] uppercase site-muted">
                      {selectedService.categoryName}
                    </p>
                    <p className="mt-0.5 font-serif text-[1.35rem] leading-tight font-semibold">{selectedService.name}</p>
                    <p className="mt-1 text-xs font-semibold site-muted">
                      {formatDuration(selectedService.durationMinutes, lang)} ·{" "}
                      {formatMoney(selectedService.priceCents, business.currency, lang)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => goToStep(0)}
                    className="shrink-0 text-xs font-bold underline underline-offset-2"
                  >
                    {t("Ndrysho", "Edit")}
                  </button>
                </div>
                <dl className="grid gap-x-6 gap-y-4 p-4 text-sm sm:grid-cols-2 sm:p-5">
                  <div>
                    <dt className="text-[0.64rem] font-bold tracking-[0.16em] uppercase site-muted">{t("Specialisti", "Specialist")}</dt>
                    <dd className="mt-1 flex items-center gap-1.5 font-semibold">
                      <IconUser className="h-3.5 w-3.5 opacity-60" />
                      {staffLabel}
                      <button
                        type="button"
                        onClick={() => goToStep(1)}
                        className="ml-1 text-xs font-bold underline underline-offset-2"
                      >
                        {t("Ndrysho", "Edit")}
                      </button>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[0.64rem] font-bold tracking-[0.16em] uppercase site-muted">{t("Data dhe ora", "Date & time")}</dt>
                    <dd className="mt-1 flex flex-wrap items-center gap-1.5 font-semibold">
                      <IconCalendar className="h-3.5 w-3.5 opacity-60" />
                      {formatDateLong(date, lang)} · {slot.time}–{slot.endTime}
                      <button
                        type="button"
                        onClick={() => goToStep(2)}
                        className="ml-1 text-xs font-bold underline underline-offset-2"
                      >
                        {t("Ndrysho", "Edit")}
                      </button>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[0.64rem] font-bold tracking-[0.16em] uppercase site-muted">{t("Emri", "Name")}</dt>
                    <dd className="mt-1 font-semibold">{details.customerName.trim()}</dd>
                    <button
                      type="button"
                      onClick={() => goToStep(4)}
                      className="mt-1 text-xs font-bold underline underline-offset-2"
                    >
                      {t("Ndrysho të dhënat", "Edit details")}
                    </button>
                  </div>
                  <div>
                    <dt className="text-[0.64rem] font-bold tracking-[0.16em] uppercase site-muted">{t("Kontakti", "Contact")}</dt>
                    <dd className="mt-1 font-semibold break-words">
                      {details.customerEmail.trim()}
                      <br />
                      {details.customerPhone.trim()}
                    </dd>
                  </div>
                  {details.note.trim() ? (
                    <div className="sm:col-span-2">
                      <dt className="text-[0.64rem] font-bold tracking-[0.16em] uppercase site-muted">{t("Shënime", "Notes")}</dt>
                      <dd className="mt-1 text-sm leading-relaxed site-muted">{details.note.trim()}</dd>
                    </div>
                  ) : null}
                </dl>
                <div className="flex items-center justify-between gap-4 border-t border-[var(--_line)] px-4 py-4 sm:px-5">
                  <span className="text-sm font-semibold site-muted">{t("Totali për t’u paguar në studio", "Total to pay at the studio")}</span>
                  <span className="font-serif text-2xl font-semibold">
                    {formatMoney(selectedService.priceCents, business.currency, lang)}
                  </span>
                </div>
              </div>

              <p className="mt-5 text-xs leading-relaxed site-muted">
                {business.autoConfirm
                  ? t("Takimi juaj do të konfirmohet menjëherë.", "Your appointment will be confirmed instantly.")
                  : t(
                      "Ky sallon shqyrton çdo kërkesë dhe e konfirmon së shpejti. Referencën e rezervimit do ta merrni menjëherë.",
                      "This salon reviews each request and confirms it shortly. You will receive a booking reference right away.",
                    )}{" "}
                {t(
                  "Anulimi falas dhe kërkesat për riplanifikim ofrohen përmes lidhjes tuaj private të rezervimit.",
                  "Free cancellation and reschedule requests are available through your private booking link.",
                )}
              </p>
            </div>
          ) : null}

          {/* Footer nav */}
          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-[var(--_line)] pt-6 sm:flex-row sm:items-center sm:justify-between">
            {step === 0 ? (
              <Link href={base} className="site-btn site-btn-outline site-btn-sm">
                {t("Kthehu te faqja", "Back to website")}
              </Link>
            ) : (
              <button type="button" onClick={goBack} className="site-btn site-btn-outline" disabled={submitting}>
                <IconChevronLeft className="h-4 w-4" />
                {t("Mbrapa", "Back")}
              </button>
            )}
            <button
              type="button"
              onClick={goNext}
              disabled={submitting || (step === 3 && (availability.loading || !slot))}
              className="site-btn site-btn-primary"
            >
              {submitting ? (
                <>
                  <IconLoader className="h-4 w-4 animate-spin" />
                  {t("Duke konfirmuar…", "Confirming…")}
                </>
              ) : step === 5 ? (
                <>
                  <IconCheck className="h-4 w-4" />
                  {t("Konfirmo rezervimin", "Confirm booking")}
                </>
              ) : step === 0 ? (
                t("Zgjidh specialistin", "Choose specialist")
              ) : step === 1 ? (
                t("Zgjidh datën", "Choose date")
              ) : step === 2 ? (
                t("Shiko oraret e lira", "See available times")
              ) : step === 3 ? (
                t("Vazhdo te të dhënat", "Continue to details")
              ) : (
                t("Rishiko rezervimin", "Review booking")
              )}
              {step < 5 && !submitting ? <IconArrowRight className="h-4 w-4" /> : null}
            </button>
          </div>
        </div>
      </div>

      {/* Summary sidebar */}
      <aside className="site-card hidden p-6 lg:sticky lg:top-28 lg:block">
        <p className="text-[0.68rem] font-bold tracking-[0.18em] uppercase site-muted">{t("Takimi juaj", "Your appointment")}</p>
        <div className="mt-4 flex items-center gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white"
            style={{ backgroundColor: "var(--brand-primary)" }}
          >
            <IconScissors className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-serif text-lg leading-tight font-semibold">{business.name}</p>
            <p className="truncate text-xs site-muted">
              {business.address}, {business.city}
            </p>
          </div>
        </div>
        <div className="site-divider my-5" />
        <dl className="space-y-3.5 text-sm">
          <div>
            <dt className="text-[0.64rem] font-bold tracking-[0.14em] uppercase site-muted">{t("Shërbimi", "Service")}</dt>
            <dd className="mt-0.5 font-semibold">
              {selectedService ? selectedService.name : <span className="font-normal site-muted">{t("Ende e pazgjedhur", "Not chosen yet")}</span>}
            </dd>
          </div>
          <div>
            <dt className="text-[0.64rem] font-bold tracking-[0.14em] uppercase site-muted">{t("Specialisti", "Specialist")}</dt>
            <dd className="mt-0.5 font-semibold">
              {selectedService ? staffLabel : <span className="font-normal site-muted">—</span>}
            </dd>
          </div>
          <div>
            <dt className="text-[0.64rem] font-bold tracking-[0.14em] uppercase site-muted">{t("Data", "Date")}</dt>
            <dd className="mt-0.5 font-semibold">
              {date ? formatDateLong(date, lang) : <span className="font-normal site-muted">{t("Ende e pazgjedhur", "Not chosen yet")}</span>}
            </dd>
          </div>
          <div>
            <dt className="text-[0.64rem] font-bold tracking-[0.14em] uppercase site-muted">{t("Ora", "Time")}</dt>
            <dd className="mt-0.5 font-semibold">
              {slot ? `${slot.time} – ${slot.endTime}` : <span className="font-normal site-muted">{t("Ende e pazgjedhur", "Not chosen yet")}</span>}
            </dd>
          </div>
        </dl>
        {selectedService ? (
          <>
            <div className="site-divider my-5" />
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold site-muted">{t("Çmimi", "Price")}</span>
              <span className="font-serif text-2xl font-semibold">
                {formatMoney(selectedService.priceCents, business.currency, lang)}
              </span>
            </div>
            <p className="mt-1.5 text-xs site-muted">
              {formatDuration(selectedService.durationMinutes, lang)} · {t("paguani në studio", "pay at the studio")}
            </p>
          </>
        ) : null}
        <div className="site-divider my-5" />
        <ul className="space-y-2 text-xs site-muted">
          <li className="flex items-start gap-2">
            <IconCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {t("Disponueshmëri në kohë reale — pa rezervime të dyfishta", "Live availability — no double bookings")}
          </li>
          <li className="flex items-start gap-2">
            <IconCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {t("Anulim falas përmes lidhjes tuaj private", "Free cancellation via your private link")}
          </li>
          <li className="flex items-start gap-2">
            <IconCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {t("Nuk kërkohet llogari ose parapagesë", "No account or prepayment required")}
          </li>
        </ul>
      </aside>
    </div>
  );
}

function SelectionDot({ selected }: { selected: boolean }) {
  return (
    <span
      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border"
      style={{
        borderColor: selected ? "var(--brand-primary)" : "var(--_line-strong)",
        backgroundColor: selected ? "var(--brand-primary)" : "transparent",
        color: "#fff",
      }}
      aria-hidden="true"
    >
      {selected ? <IconCheck className="h-3 w-3" /> : null}
    </span>
  );
}
