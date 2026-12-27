import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { getBookingsForBusiness } from "@/lib/bookings";
import { getServices, getStaff } from "@/lib/businesses";
import {
  addDaysISO,
  isValidISODate,
  monthMatrix,
  nowInTimeZone,
  startOfWeekISO,
} from "@/lib/format";
import { AppointmentsClient, type AppointmentsView, type StatusFilter } from "@/components/admin/AppointmentsClient";
import type { BookingStatus } from "@/lib/types";
import { getI18n } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Takimet · Admin", "Appointments · Admin"), robots: { index: false, follow: false } };
}

const STATUSES: BookingStatus[] = ["pending", "confirmed", "completed", "cancelled"];

export default async function AdminAppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; date?: string; status?: string; staff?: string; highlight?: string }>;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const { business } = session;

  const sp = await searchParams;
  const today = nowInTimeZone(business.timezone).date;
  const view: AppointmentsView = sp.view === "week" || sp.view === "month" ? sp.view : "day";
  const date = typeof sp.date === "string" && isValidISODate(sp.date) ? sp.date : today;
  const status: StatusFilter = STATUSES.includes(sp.status as BookingStatus) ? (sp.status as BookingStatus) : "all";

  const staff = getStaff(business.id);
  const services = getServices(business.id);
  const staffParam = Number(sp.staff);
  const staffFilter = staff.some((member) => member.id === staffParam) ? staffParam : "all";

  let from = date;
  let to = date;
  if (view === "week") {
    from = startOfWeekISO(date);
    to = addDaysISO(from, 6);
  } else if (view === "month") {
    const year = Number(date.slice(0, 4));
    const month = Number(date.slice(5, 7)) - 1;
    const weeks = monthMatrix(year, month);
    from = weeks[0][0];
    to = weeks[weeks.length - 1][6];
  }

  const allInRange = getBookingsForBusiness(business.id, { from, to });
  const bookings = allInRange.filter((booking) => {
    if (status !== "all" && booking.status !== status) return false;
    if (staffFilter !== "all" && booking.staffId !== staffFilter) return false;
    return true;
  });

  const highlightParam = Number(sp.highlight);
  const highlightId = bookings.some((booking) => booking.id === highlightParam) ? highlightParam : null;

  return (
    <AppointmentsClient
      business={{
        slug: business.slug,
        currency: business.currency,
        timezone: business.timezone,
        maxAdvanceDays: business.maxAdvanceDays,
      }}
      today={today}
      view={view}
      date={date}
      status={status}
      staffFilter={staffFilter}
      from={from}
      to={to}
      bookings={bookings}
      totalInRange={allInRange.length}
      staff={staff.map((member) => ({
        id: member.id,
        name: member.name,
        isActive: member.isActive,
        serviceIds: member.serviceIds,
      }))}
      existingServiceIds={services.map((service) => service.id)}
      highlightId={highlightId}
    />
  );
}
