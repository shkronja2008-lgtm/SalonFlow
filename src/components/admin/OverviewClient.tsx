"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { adminApi, type ApiResult } from "@/components/admin/api";
import {
  AdminPageHeader,
  Alert,
  DemoBadge,
  EmptyState,
  Spinner,
  StatusBadge,
} from "@/components/admin/ui";
import {
  IconAlert,
  IconArrowRight,
  IconCalendar,
  IconCheck,
  IconClock,
  IconPalette,
  IconRepeat,
  IconScissors,
  IconUsers,
  IconX,
} from "@/components/icons";
import {
  formatDateLong,
  formatDateMedium,
  formatDuration,
  formatMoney,
  initials,
  phoneHref,
} from "@/lib/format";
import type { DashboardSummary } from "@/lib/bookings";
import { STATUS_LABELS, type Booking } from "@/lib/types";

interface OverviewClientProps {
  business: {
    id: number;
    name: string;
    slug: string;
    timezone: string;
    currency: string;
    autoConfirm: boolean;
  };
  summary: DashboardSummary;
}

export function OverviewClient({ business, summary }: OverviewClientProps) {
  const router = useRouter();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const runAction = async (
    key: string,
    url: string,
    options: { method: string; body: unknown },
    successText: string,
  ): Promise<boolean> => {
    setBusyKey(key);
    setFeedback(null);
    const result: ApiResult<Record<string, unknown>> = await adminApi(url, options);
    setBusyKey(null);
    if (!result.ok) {
      setFeedback({ tone: "error", text: result.error.message });
      return false;
    }
    setFeedback({ tone: "success", text: successText });
    router.refresh();
    return true;
  };

  const pendingAppointments = useMemo(() => {
    const map = new Map<number, Booking>();
    for (const booking of [...summary.todaysAppointments, ...summary.upcomingAppointments]) {
      if (booking.status === "pending") map.set(booking.id, booking);
    }
    return Array.from(map.values()).sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
  }, [summary]);

  const stats = [
    {
      label: "Today",
      value: summary.todaysAppointments.length,
      hint: formatDateLong(summary.today),
      icon: IconCalendar,
      tone: "bg-espresso text-cream",
    },
    {
      label: "Next 7 days",
      value: summary.weekCount,
      hint: "Confirmed & pending appointments",
      icon: IconClock,
      tone: "bg-sage-soft text-sage",
    },
    {
      label: "Awaiting confirmation",
      value: summary.pendingCount,
      hint: `${summary.openRequests.length} reschedule ${summary.openRequests.length === 1 ? "request" : "requests"}`,
      icon: IconAlert,
      tone: "bg-amber-soft text-amber",
    },
    {
      label: "All-time appointments",
      value: summary.totalBookings,
      hint: `${summary.completedCount} completed · ${summary.cancelledCount} cancelled`,
      icon: IconScissors,
      tone: "bg-info-soft text-info",
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Overview"
        title={`Welcome back to ${business.name}`}
        description={`Today is ${formatDateLong(summary.today)} (${business.timezone}). Here is what needs your attention.`}
        actions={
          <>
            <Link href="/admin/appointments" className="admin-btn admin-btn-primary">
              <IconCalendar className="h-4 w-4" /> Open calendar
            </Link>
            <a href={`/b/${business.slug}/book`} target="_blank" rel="noreferrer" className="admin-btn admin-btn-secondary">
              Public booking page <IconArrowRight className="h-3.5 w-3.5" />
            </a>
          </>
        }
      />

      {!business.autoConfirm ? (
        <Alert tone="info">
          Manual confirmation is on: new online bookings arrive as <strong>Pending</strong> until you confirm or reject
          them here.
        </Alert>
      ) : null}

      {feedback ? <Alert tone={feedback.tone}>{feedback.text}</Alert> : null}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="admin-card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[0.68rem] font-bold tracking-[0.1em] text-taupe uppercase">{stat.label}</p>
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${stat.tone}`}>
                <stat.icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 font-serif text-[2.2rem] leading-none font-semibold text-ink">{stat.value}</p>
            <p className="mt-1.5 text-xs leading-snug text-taupe">{stat.hint}</p>
          </div>
        ))}
      </div>

      {summary.openRequests.length > 0 ? (
        <section className="admin-card overflow-hidden">
          <div className="flex items-center gap-2.5 border-b border-line px-4 py-3.5 sm:px-5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-soft text-amber">
              <IconRepeat className="h-4 w-4" />
            </span>
            <h2 className="font-serif text-xl font-semibold text-ink">Reschedule requests</h2>
            <span className="admin-badge status-pending">{summary.openRequests.length} open</span>
          </div>
          <ul className="divide-y divide-line">
            {summary.openRequests.map(({ request, booking }) => {
              const busy = busyKey === `req-${request.id}`;
              return (
                <li key={request.id} className="flex flex-col gap-3 px-4 py-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink">
                      {booking.customerName}
                      <span className="font-mono text-xs font-semibold text-taupe">{booking.reference}</span>
                      {booking.isDemo ? <DemoBadge /> : null}
                    </p>
                    <p className="mt-1 text-sm text-ink-soft">
                      {booking.serviceName} · currently{" "}
                      <span className="font-semibold">
                        {formatDateMedium(booking.date)} at {booking.startTime}
                      </span>
                    </p>
                    <p className="mt-1 text-sm font-semibold text-amber">
                      Requested: {formatDateMedium(request.requestedDate)} at {request.requestedTime}
                      {request.requestedStaffName ? ` with ${request.requestedStaffName}` : ""}
                    </p>
                    {request.message ? (
                      <p className="mt-1.5 rounded-lg bg-linen px-3 py-2 text-xs leading-relaxed text-ink-soft">
                        “{request.message}”
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      className="admin-btn admin-btn-success admin-btn-sm"
                      disabled={busyKey !== null}
                      onClick={() =>
                        void runAction(
                          `req-${request.id}`,
                          `/api/admin/reschedule-requests/${request.id}`,
                          { method: "POST", body: { action: "approve" } },
                          `Moved ${booking.reference} to ${formatDateMedium(request.requestedDate)} at ${request.requestedTime}.`,
                        )
                      }
                    >
                      {busy ? <Spinner className="h-3.5 w-3.5" /> : <IconCheck className="h-3.5 w-3.5" />} Approve
                    </button>
                    <button
                      type="button"
                      className="admin-btn admin-btn-secondary admin-btn-sm"
                      disabled={busyKey !== null}
                      onClick={() =>
                        void runAction(
                          `req-${request.id}`,
                          `/api/admin/reschedule-requests/${request.id}`,
                          { method: "POST", body: { action: "decline" } },
                          `Declined the reschedule request for ${booking.reference}. The original time is unchanged.`,
                        )
                      }
                    >
                      <IconX className="h-3.5 w-3.5" /> Decline
                    </button>
                    <Link
                      href={`/admin/appointments?view=day&date=${booking.date}&highlight=${booking.id}`}
                      className="admin-btn admin-btn-ghost admin-btn-sm"
                    >
                      View
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        <div className="space-y-6">
          <section className="admin-card overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sand text-espresso">
                  <IconCalendar className="h-4 w-4" />
                </span>
                <h2 className="font-serif text-xl font-semibold text-ink">Today’s schedule</h2>
              </div>
              <Link href="/admin/appointments" className="text-xs font-bold text-espresso hover:underline">
                Open calendar →
              </Link>
            </div>
            {summary.todaysAppointments.length === 0 ? (
              <EmptyState
                icon={<IconCalendar className="h-5 w-5" />}
                title="Nothing booked today"
                description="Enjoy the quiet — or share your booking link to fill the chair."
              />
            ) : (
              <ul className="divide-y divide-line">
                {summary.todaysAppointments.map((booking) => (
                  <li key={booking.id} className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
                    <div className="w-28 shrink-0">
                      <p className="text-sm font-bold text-ink">{booking.startTime}</p>
                      <p className="text-[0.7rem] text-taupe">
                        {booking.endTime} · {formatDuration(booking.durationMinutes)}
                      </p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{booking.serviceName}</p>
                      <p className="truncate text-xs text-taupe">
                        {booking.customerName} · {booking.staffName || "Any specialist"}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      {booking.isDemo ? <DemoBadge /> : null}
                      <StatusBadge status={booking.status} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="admin-card overflow-hidden">
            <div className="flex items-center gap-2.5 border-b border-line px-4 py-3.5 sm:px-5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sand text-espresso">
                <IconClock className="h-4 w-4" />
              </span>
              <h2 className="font-serif text-xl font-semibold text-ink">Upcoming appointments</h2>
            </div>
            {summary.upcomingAppointments.length === 0 ? (
              <EmptyState
                icon={<IconClock className="h-5 w-5" />}
                title="No upcoming appointments"
                description="New online bookings will appear here automatically."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="admin-table w-full min-w-[34rem]">
                  <thead>
                    <tr>
                      <th>When</th>
                      <th>Service</th>
                      <th>Customer</th>
                      <th>Specialist</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.upcomingAppointments.map((booking) => (
                      <tr key={booking.id}>
                        <td className="whitespace-nowrap">
                          <p className="font-bold text-ink">{formatDateMedium(booking.date)}</p>
                          <p className="text-xs text-taupe">{booking.startTime}</p>
                        </td>
                        <td>
                          <p className="font-semibold text-ink">{booking.serviceName}</p>
                          <p className="text-xs text-taupe">{formatMoney(booking.priceCents, business.currency)}</p>
                        </td>
                        <td>
                          <p className="font-semibold text-ink">{booking.customerName}</p>
                          <p className="text-xs text-taupe">{booking.customerPhone}</p>
                        </td>
                        <td className="whitespace-nowrap text-ink-soft">{booking.staffName || "Any"}</td>
                        <td>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {booking.isDemo ? <DemoBadge /> : null}
                            <StatusBadge status={booking.status} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="admin-card overflow-hidden">
            <div className="flex items-center gap-2.5 border-b border-line px-4 py-3.5 sm:px-5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-soft text-amber">
                <IconAlert className="h-4 w-4" />
              </span>
              <h2 className="font-serif text-xl font-semibold text-ink">Needs confirmation</h2>
            </div>
            {pendingAppointments.length === 0 ? (
              <EmptyState
                icon={<IconCheck className="h-5 w-5" />}
                title="All caught up"
                description="No pending appointments are waiting for a decision."
              />
            ) : (
              <ul className="divide-y divide-line">
                {pendingAppointments.map((booking) => {
                  const busy = busyKey === `booking-${booking.id}`;
                  return (
                    <li key={booking.id} className="px-4 py-3.5 sm:px-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-ink">{booking.customerName}</p>
                          <p className="mt-0.5 truncate text-xs text-taupe">
                            {booking.serviceName} · {booking.staffName || "Any specialist"}
                          </p>
                        </div>
                        <StatusBadge status={booking.status} />
                      </div>
                      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-ink-soft">
                        <span>
                          {formatDateMedium(booking.date)} at {booking.startTime}
                        </span>
                        <span className="font-mono text-[0.68rem] font-medium text-taupe">{booking.reference}</span>
                        {booking.isDemo ? <DemoBadge /> : null}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="admin-btn admin-btn-success admin-btn-sm"
                          disabled={busyKey !== null}
                          onClick={() =>
                            void runAction(
                              `booking-${booking.id}`,
                              `/api/admin/bookings/${booking.id}`,
                              { method: "PATCH", body: { action: "confirm" } },
                              `Confirmed ${booking.customerName} on ${formatDateMedium(booking.date)} at ${booking.startTime}.`,
                            )
                          }
                        >
                          {busy ? <Spinner className="h-3.5 w-3.5" /> : <IconCheck className="h-3.5 w-3.5" />} Confirm
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn-danger admin-btn-sm"
                          disabled={busyKey !== null}
                          onClick={() =>
                            void runAction(
                              `booking-${booking.id}`,
                              `/api/admin/bookings/${booking.id}`,
                              { method: "PATCH", body: { action: "reject" } },
                              `Rejected the request from ${booking.customerName}. The slot was released.`,
                            )
                          }
                        >
                          <IconX className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="admin-card overflow-hidden">
            <div className="flex items-center gap-2.5 border-b border-line px-4 py-3.5 sm:px-5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sand text-espresso">
                <IconUsers className="h-4 w-4" />
              </span>
              <h2 className="font-serif text-xl font-semibold text-ink">Recent customers</h2>
            </div>
            {summary.recentCustomers.length === 0 ? (
              <EmptyState icon={<IconUsers className="h-5 w-5" />} title="No customers yet" />
            ) : (
              <ul className="divide-y divide-line">
                {summary.recentCustomers.map((customer) => (
                  <li key={customer.email || customer.phone} className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sand text-xs font-bold text-espresso">
                      {initials(customer.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-ink">
                        {customer.name}
                        {customer.isDemo ? <DemoBadge /> : null}
                      </p>
                      <p className="truncate text-xs text-taupe">
                        {customer.email}
                        {customer.phone ? (
                          <>
                            {" · "}
                            <a href={phoneHref(customer.phone)} className="hover:underline">
                              {customer.phone}
                            </a>
                          </>
                        ) : null}
                      </p>
                      <p className="mt-1 text-[0.7rem] font-semibold text-ink-soft">
                        {customer.bookingsCount} {customer.bookingsCount === 1 ? "appointment" : "appointments"} · last{" "}
                        {formatDateMedium(customer.lastDate)} · {STATUS_LABELS[customer.lastStatus]}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="admin-card p-4 sm:p-5">
            <h2 className="font-serif text-xl font-semibold text-ink">Quick actions</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link href="/admin/services" className="admin-btn admin-btn-secondary admin-btn-sm justify-start">
                <IconScissors className="h-3.5 w-3.5" /> Services
              </Link>
              <Link href="/admin/staff" className="admin-btn admin-btn-secondary admin-btn-sm justify-start">
                <IconUsers className="h-3.5 w-3.5" /> Team
              </Link>
              <Link href="/admin/website" className="admin-btn admin-btn-secondary admin-btn-sm justify-start">
                <IconPalette className="h-3.5 w-3.5" /> Customize website
              </Link>
              <Link href="/admin/testimonials" className="admin-btn admin-btn-secondary admin-btn-sm justify-start">
                <IconCheck className="h-3.5 w-3.5" /> Reviews
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
