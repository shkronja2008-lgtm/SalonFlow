"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { AppointmentModal, type StaffOption } from "@/components/admin/AppointmentModal";
import {
  AdminPageHeader,
  Alert,
  DemoBadge,
  EmptyState,
  Spinner,
  StatusBadge,
} from "@/components/admin/ui";
import {
  IconCalendar,
  IconChevronLeft,
  IconChevronRight,
  IconRepeat,
} from "@/components/icons";
import {
  addDaysISO,
  calendarWeekdays,
  dayOfWeekISO,
  formatDateLong,
  formatDateMedium,
  formatDuration,
  formatMoney,
  formatMonthYear,
  formatDateShort,
  monthMatrix,
} from "@/lib/format";
import { useLang, useT } from "@/components/LangProvider";
import type { Booking, BookingStatus } from "@/lib/types";

export type AppointmentsView = "day" | "week" | "month";
export type StatusFilter = BookingStatus | "all";

interface AppointmentsClientProps {
  business: { slug: string; currency: string; timezone: string; maxAdvanceDays: number };
  today: string;
  view: AppointmentsView;
  date: string;
  status: StatusFilter;
  staffFilter: number | "all";
  from: string;
  to: string;
  bookings: Booking[];
  totalInRange: number;
  staff: StaffOption[];
  existingServiceIds: number[];
  highlightId: number | null;
}

const STATUS_CARD: Record<BookingStatus, string> = {
  pending: "border-l-amber bg-amber-soft hover:brightness-[0.98]",
  confirmed: "border-l-sage bg-sage-soft hover:brightness-[0.98]",
  completed: "border-l-info bg-info-soft hover:brightness-[0.98]",
  cancelled: "border-l-danger bg-danger-soft/70 opacity-70 hover:opacity-100",
};

const STATUS_DOT: Record<BookingStatus, string> = {
  pending: "bg-amber",
  confirmed: "bg-sage",
  completed: "bg-info",
  cancelled: "bg-danger",
};

const STATUSES: BookingStatus[] = ["pending", "confirmed", "completed", "cancelled"];

function monthShort(iso: string, lang: Parameters<typeof formatDateShort>[1]): string {
  return formatDateShort(iso, lang).split(" ")[1] ?? "";
}
export function AppointmentsClient({
  business,
  today,
  view,
  date,
  status,
  staffFilter,
  from,
  to,
  bookings,
  totalInRange,
  staff,
  existingServiceIds,
  highlightId,
}: AppointmentsClientProps) {
  const t = useT();
  const lang = useLang();
  const statusLabels: Record<BookingStatus, string> = {
    pending: t("Në pritje", "Pending"),
    confirmed: t("Konfirmuar", "Confirmed"),
    completed: t("Përfunduar", "Completed"),
    cancelled: t("Anuluar", "Cancelled"),
  };
  const viewLabels: Record<AppointmentsView, string> = {
    day: t("Ditë", "Day"),
    week: t("Javë", "Week"),
    month: t("Muaj", "Month"),
  };
  const weekdayLabels: readonly string[] = calendarWeekdays(lang);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedId, setSelectedId] = useState<number | null>(highlightId);
  const [notice, setNotice] = useState<string | null>(null);

  const maxDate = useMemo(() => addDaysISO(today, business.maxAdvanceDays), [today, business.maxAdvanceDays]);
  const selected = bookings.find((booking) => booking.id === selectedId) ?? null;
  const hasFilters = status !== "all" || staffFilter !== "all";

  const navigate = (next: { view?: AppointmentsView; date?: string; status?: StatusFilter; staff?: number | "all" }) => {
    const nextView = next.view ?? view;
    const nextDate = next.date ?? date;
    const nextStatus = next.status ?? status;
    const nextStaff = next.staff ?? staffFilter;
    const params = new URLSearchParams();
    params.set("view", nextView);
    params.set("date", nextDate);
    if (nextStatus !== "all") params.set("status", nextStatus);
    if (nextStaff !== "all") params.set("staff", String(nextStaff));
    setNotice(null);
    startTransition(() => router.push(`/admin/appointments?${params.toString()}`));
  };

  const shiftDate = (direction: -1 | 1) => {
    if (view === "day") {
      navigate({ date: addDaysISO(date, direction) });
    } else if (view === "week") {
      navigate({ date: addDaysISO(date, direction * 7) });
    } else {
      const year = Number(date.slice(0, 4));
      const month = Number(date.slice(5, 7)) - 1;
      const target = new Date(Date.UTC(year, month + direction, 1));
      const iso = `${target.getUTCFullYear()}-${String(target.getUTCMonth() + 1).padStart(2, "0")}-01`;
      navigate({ date: iso });
    }
  };

  const rangeLabel =
    view === "day"
      ? formatDateLong(date, lang)
      : view === "week"
        ? `${formatDateMedium(from, lang)} – ${formatDateMedium(to, lang)}`
        : formatMonthYear(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, lang);

  const handleChanged = (message: string) => {
    setSelectedId(null);
    setNotice(message);
    router.refresh();
  };

  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, index) => addDaysISO(from, index)), [from]);
  const weeks = useMemo(
    () => monthMatrix(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1),
    [date],
  );
  const currentMonthKey = date.slice(0, 7);

  const byDate = useMemo(() => {
    const map = new Map<string, Booking[]>();
    for (const booking of bookings) {
      const list = map.get(booking.date) ?? [];
      list.push(booking);
      map.set(booking.date, list);
    }
    return map;
  }, [bookings]);

  const clearFilters = () => navigate({ status: "all", staff: "all" });

  const emptyState = (
    <EmptyState
      icon={<IconCalendar className="h-5 w-5" />}
      title={
        hasFilters
          ? t("Asnjë takim nuk përputhet me këto filtra", "No appointments match these filters")
          : view === "day"
            ? t("Asnjë takim në këtë ditë", "No appointments on this day")
            : t("Asnjë takim në këtë periudhë", "No appointments in this period")
      }
      description={
        hasFilters
          ? t(
              "Provoni një status ose specialist tjetër, ose pastroni filtrat për të parë gjithçka.",
              "Try a different status or specialist, or clear the filters to see everything.",
            )
          : t(
              "Rezervimet e bëra përmes faqes tuaj do të shfaqen këtu automatikisht.",
              "Bookings made through your website will appear here automatically.",
            )
      }
      action={
        <div className="flex flex-wrap justify-center gap-2">
          {hasFilters ? (
            <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={clearFilters}>
              {t("Pastro filtrat", "Clear filters")}
            </button>
          ) : null}
          {view !== "day" || date !== today ? (
            <button
              type="button"
              className="admin-btn admin-btn-secondary admin-btn-sm"
              onClick={() => navigate({ view: "day", date: today })}
            >
              {t("Shko te sot", "Go to today")}
            </button>
          ) : null}
        </div>
      }
    />
  );

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow={t("Takimet", "Appointments")}
        title={t("Kalendari", "Calendar")}
        description={`${bookings.length} ${
          bookings.length === 1 ? t("takim", "appointment") : t("takime", "appointments")
        }${
          hasFilters
            ? t(` të shfaqura nga ${totalInRange} në këtë periudhë`, ` shown of ${totalInRange} in this period`)
            : t(" në këtë periudhë", " in this period")
        } · ${t("oraret shfaqen në", "times shown in")} ${business.timezone}.`}
      />

      {notice ? <Alert tone="success">{notice}</Alert> : null}

      <section className={`admin-card overflow-hidden transition-opacity ${isPending ? "opacity-70" : ""}`}>
        <div className="flex flex-col gap-4 border-b border-line px-4 py-4 sm:px-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => shiftDate(-1)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line-strong bg-cream text-ink hover:bg-sand"
                aria-label={`${t("I mëparshmi", "Previous")} ${viewLabels[view]}`}
              >
                <IconChevronLeft className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => navigate({ date: today })} className="admin-btn admin-btn-secondary admin-btn-sm shrink-0">
                {t("Sot", "Today")}
              </button>
              <button
                type="button"
                onClick={() => shiftDate(1)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line-strong bg-cream text-ink hover:bg-sand"
                aria-label={`${t("I tjetri", "Next")} ${viewLabels[view]}`}
              >
                <IconChevronRight className="h-4 w-4" />
              </button>
              <h2 className="ml-1 min-w-0 truncate font-serif text-[1.45rem] leading-tight font-semibold text-ink sm:text-2xl">
                {rangeLabel}
              </h2>
            </div>

            <div className="flex items-center justify-between gap-2 sm:justify-start lg:justify-end">
              <div className="inline-flex rounded-xl border border-line-strong bg-linen p-1" role="group" aria-label={t("Pamja e kalendarit", "Calendar view")}>
                {(["day", "week", "month"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => navigate({ view: option })}
                    aria-pressed={view === option}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-bold capitalize transition-colors ${
                      view === option ? "bg-espresso text-cream" : "text-ink-soft hover:text-ink"
                    }`}
                  >
                    {viewLabels[option]}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setNotice(null);
                  startTransition(() => router.refresh());
                }}
                className="admin-btn admin-btn-secondary admin-btn-sm"
                title={t("Ringarko takimet", "Reload appointments")}
              >
                {isPending ? <Spinner className="h-3.5 w-3.5" /> : <IconRepeat className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{t("Rifresko", "Refresh")}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="sr-only" htmlFor="filter-status">
              {t("Filtro sipas statusit", "Filter by status")}
            </label>
            <select
              id="filter-status"
              value={status}
              onChange={(event) => navigate({ status: event.target.value as StatusFilter })}
              className="admin-input !w-auto !py-1.5 !text-xs"
            >
              <option value="all">{t("Të gjitha statuset", "All statuses")}</option>
              {STATUSES.map((item) => (
                <option key={item} value={item}>
                  {statusLabels[item]}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="filter-staff">
              {t("Filtro sipas specialistit", "Filter by specialist")}
            </label>
            <select
              id="filter-staff"
              value={staffFilter === "all" ? "all" : String(staffFilter)}
              onChange={(event) =>
                navigate({ staff: event.target.value === "all" ? "all" : Number(event.target.value) })
              }
              className="admin-input !w-auto !py-1.5 !text-xs"
            >
              <option value="all">{t("Të gjithë specialistët", "All specialists")}</option>
              {staff.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                  {member.isActive ? "" : ` (${t("joaktiv", "inactive")})`}
                </option>
              ))}
            </select>
            {hasFilters ? (
              <button type="button" onClick={clearFilters} className="admin-btn admin-btn-ghost admin-btn-sm">
                {t("Pastro filtrat", "Clear filters")}
              </button>
            ) : null}
            <div className="ml-auto hidden items-center gap-3 text-[0.68rem] font-semibold text-taupe sm:flex">
              {STATUSES.map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <span className={`h-2 w-2 rounded-full ${STATUS_DOT[item]}`} />
                  {statusLabels[item]}
                </span>
              ))}
            </div>
          </div>
        </div>

        {bookings.length === 0 ? (
          emptyState
        ) : view === "day" ? (
          <div className="divide-y divide-line">
            {bookings.map((booking) => (
              <button
                key={booking.id}
                type="button"
                onClick={() => setSelectedId(booking.id)}
                className={`flex w-full flex-col gap-3 px-4 py-4 text-left transition-colors hover:bg-linen sm:flex-row sm:items-center sm:gap-5 sm:px-5 ${
                  booking.status === "cancelled" ? "opacity-60" : ""
                }`}
              >
                <div className="flex w-36 shrink-0 items-baseline gap-2 sm:block">
                  <p className="font-serif text-2xl leading-none font-semibold text-ink">{booking.startTime}</p>
                  <p className="mt-1 text-[0.7rem] text-taupe">
                    {t("deri", "to")} {booking.endTime} · {formatDuration(booking.durationMinutes, lang)}
                  </p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">{booking.serviceName}</p>
                  <p className="mt-0.5 truncate text-xs text-taupe">
                    {booking.customerName} · {booking.customerPhone} · {booking.staffName || t("I pari i lirë", "First available")}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:w-52 sm:justify-end">
                  {booking.isDemo ? <DemoBadge /> : null}
                  <StatusBadge status={booking.status} />
                  <span className="ml-1 hidden text-sm font-bold text-ink sm:inline">
                    {formatMoney(booking.priceCents, business.currency, lang)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        ) : view === "week" ? (
          <div className="overflow-x-auto">
            <div className="grid min-w-[62rem] grid-cols-7">
              {weekDays.map((day) => {
                const dayBookings = byDate.get(day) ?? [];
                const isToday = day === today;
                return (
                  <div key={day} className="min-h-[21rem] border-r border-line last:border-r-0">
                    <div className={`border-b border-line px-2.5 py-2.5 ${isToday ? "bg-sand" : ""}`}>
                      <button
                        type="button"
                        onClick={() => navigate({ view: "day", date: day })}
                        className="group flex w-full items-center justify-between gap-1 text-left"
                        title={t("Hap pamjen ditore", "Open day view")}
                      >
                        <span className="text-[0.66rem] font-bold tracking-[0.1em] text-taupe uppercase">
                          {weekdayLabels[(dayOfWeekISO(day) + 6) % 7]}
                        </span>
                        <span
                          className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 font-serif text-lg leading-none font-semibold transition-colors ${
                            isToday ? "bg-espresso text-cream" : "text-ink group-hover:bg-sand"
                          }`}
                        >
                          {Number(day.slice(8, 10))}
                        </span>
                      </button>
                      <p className="text-[0.66rem] text-taupe">{monthShort(day, lang)}</p>
                    </div>
                    <div className="space-y-1.5 p-1.5">
                      {dayBookings.length === 0 ? (
                        <p className="px-1 pt-2 text-center text-[0.68rem] text-taupe/70">—</p>
                      ) : (
                        dayBookings.map((booking) => (
                          <button
                            key={booking.id}
                            type="button"
                            onClick={() => setSelectedId(booking.id)}
                            className={`block w-full rounded-lg border-l-[3px] px-2 py-1.5 text-left transition-[filter] ${STATUS_CARD[booking.status]}`}
                          >
                            <p className="flex items-center justify-between gap-1 text-[0.7rem] font-bold text-ink">
                              <span>{booking.startTime}</span>
                              {booking.isDemo ? <span className="text-[0.6rem] font-bold text-caramel-deep">DEMO</span> : null}
                            </p>
                            <p className="mt-0.5 truncate text-[0.72rem] font-semibold text-ink">{booking.serviceName}</p>
                            <p className="truncate text-[0.66rem] text-ink-soft/80">
                              {booking.customerName} · {booking.staffName || t("Kushdo", "Any")}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[54rem]">
              <div className="grid grid-cols-7 border-b border-line bg-linen">
                {weekdayLabels.map((label) => (
                  <div
                    key={label}
                    className="px-2.5 py-2 text-[0.66rem] font-bold tracking-[0.1em] text-taupe uppercase"
                  >
                    {label}
                  </div>
                ))}
              </div>
              {weeks.map((week) => (
                <div key={week[0]} className="grid grid-cols-7 border-b border-line last:border-b-0">
                  {week.map((day) => {
                    const dayBookings = byDate.get(day) ?? [];
                    const inMonth = day.slice(0, 7) === currentMonthKey;
                    const isToday = day === today;
                    const shown = dayBookings.slice(0, 3);
                    const extra = dayBookings.length - shown.length;
                    return (
                      <div
                        key={day}
                        className={`min-h-[7.5rem] border-r border-line p-1.5 last:border-r-0 ${inMonth ? "" : "bg-linen/70"}`}
                      >
                        <button
                          type="button"
                          onClick={() => navigate({ view: "day", date: day })}
                          className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 font-serif text-base leading-none font-semibold transition-colors ${
                            isToday
                              ? "bg-espresso text-cream"
                              : inMonth
                                ? "text-ink hover:bg-sand"
                                : "text-taupe hover:bg-sand"
                          }`}
                          title={t(`Hap ${formatDateMedium(day, lang)}`, `Open ${formatDateMedium(day, lang)}`)}
                        >
                          {Number(day.slice(8, 10))}
                        </button>
                        <div className="mt-1 space-y-1">
                          {shown.map((booking) => (
                            <button
                              key={booking.id}
                              type="button"
                              onClick={() => setSelectedId(booking.id)}
                              className={`flex w-full items-center gap-1.5 rounded-md border-l-[3px] px-1.5 py-1 text-left transition-[filter] ${STATUS_CARD[booking.status]}`}
                              title={`${booking.startTime} ${booking.serviceName} — ${booking.customerName}`}
                            >
                              <span className="shrink-0 text-[0.64rem] font-bold text-ink">{booking.startTime}</span>
                              <span className="truncate text-[0.66rem] font-semibold text-ink">
                                {booking.customerName}
                              </span>
                            </button>
                          ))}
                          {extra > 0 ? (
                            <button
                              type="button"
                              onClick={() => navigate({ view: "day", date: day })}
                              className="w-full px-1.5 text-left text-[0.66rem] font-bold text-espresso hover:underline"
                            >
                              +{extra} {t("të tjera", "more")}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <p className="text-xs leading-relaxed text-taupe">
        {t(
          "Klikoni çdo takim për të parë detajet e plota, për të konfirmuar ose refuzuar kërkesat në pritje, për të riplanifikuar, përfunduar ose anuluar. Klientët gjithashtu mund të anulojnë ose të kërkojnë një orar të ri nga lidhja e tyre private e rezervimit.",
          "Click any appointment to see full details, confirm or reject pending requests, reschedule, complete or cancel. Customers can also cancel or request a new time from their private booking link.",
        )}
      </p>

      {selected ? (
        <AppointmentModal
          key={selected.id}
          slug={business.slug}
          currency={business.currency}
          today={today}
          maxDate={maxDate}
          booking={selected}
          staff={staff}
          serviceExists={selected.serviceId != null && existingServiceIds.includes(selected.serviceId)}
          onClose={() => setSelectedId(null)}
          onChanged={handleChanged}
        />
      ) : null}
    </div>
  );
}
