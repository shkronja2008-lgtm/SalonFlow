import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  getBusinessBySlug,
  getBusinessHours,
  getCategories,
  getClosedDates,
  getServices,
  getStaff,
} from "@/lib/businesses";
import { BookingWizard } from "@/components/site/BookingWizard";
import { IconCheck, IconClock, IconPhone } from "@/components/icons";
import { formatDuration, phoneHref } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { toInt } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const business = getBusinessBySlug((await params).slug);
  const { t } = await getI18n();
  return {
    title: t("Rezervo termin", "Book an Appointment"),
    description: t(
      `Rezervoni takimin tuaj online në ${business?.name ?? "studion tonë"} — zgjidhni shërbimin, specialistin, datën dhe orarin.`,
      `Book your appointment online at ${business?.name ?? "the studio"} — choose a service, specialist, date and time.`,
    ),
  };
}

export default async function BookPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const { lang, t } = await getI18n();
  const business = getBusinessBySlug(slug);
  if (!business) notFound();

  const base = `/b/${business.slug}`;
  const services = getServices(business.id, { activeOnly: true });
  const categories = getCategories(business.id);
  const staff = getStaff(business.id, { activeOnly: true });
  const hours = getBusinessHours(business.id);
  const closedDates = getClosedDates(business.id).map((entry) => entry.date);

  const rawService = Array.isArray(query.service) ? query.service[0] : query.service;
  const rawStaff = Array.isArray(query.staff) ? query.staff[0] : query.staff;
  const parsedService = toInt(rawService, NaN);
  const parsedStaff = toInt(rawStaff, NaN);

  const totalMinutes = services.reduce((sum, service) => sum + service.durationMinutes, 0);

  return (
    <>
      <section className="relative overflow-hidden border-b border-[var(--_line)]" style={{ backgroundColor: "var(--brand-surface)" }}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-24 h-80 w-80 rounded-full opacity-20"
          style={{ backgroundColor: "var(--brand-accent)" }}
        />
        <div className="site-container relative py-12 sm:py-16">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="site-eyebrow">{t("Rezervim online", "Online booking")}</p>
              <h1 className="site-heading mt-4 text-[2.5rem] sm:text-[3.2rem]">{t("Rezervoni momentin tuaj", "Reserve your moment")}</h1>
              <p className="mt-4 text-[0.98rem] leading-relaxed site-muted">
                {t(
                  "Zgjidhni një shërbim, zgjidhni specialistin, shikoni oraret e lira në kohë reale dhe konfirmoni për rreth një minutë. Nuk nevojitet llogari dhe as parapagesë.",
                  "Pick a service, choose your specialist, see real-time available times and confirm in about a minute. No account and no prepayment needed.",
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold site-muted">
              <span className="inline-flex items-center gap-1.5">
                <IconCheck className="h-4 w-4" /> {services.length} {services.length === 1 ? t("shërbim", "service") : t("shërbime", "services")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <IconClock className="h-4 w-4" /> {formatDuration(totalMinutes, lang)} {t("trajtimesh", "of treatments")}
              </span>
              {business.phone ? (
                <a href={phoneHref(business.phone)} className="site-link inline-flex items-center gap-1.5 !no-underline">
                  <IconPhone className="h-4 w-4" /> {business.phone}
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <section className="py-10 sm:py-14">
        <div className="site-container">
          {services.length === 0 ? (
            <div className="site-panel mx-auto max-w-xl px-6 py-14 text-center">
              <h2 className="site-heading text-2xl">{t("Rezervimi online është përkohësisht i padisponueshëm", "Online booking is briefly unavailable")}</h2>
              <p className="mt-2 text-sm site-muted">
                {t(
                  "Aktualisht nuk ka shërbime të rezervueshme. Ju lutemi telefononi studion dhe do të gjejmë një orar për ju.",
                  "There are no bookable services right now. Please call the studio and we will find a time for you.",
                )}
              </p>
              {business.phone ? (
                <a href={phoneHref(business.phone)} className="site-btn site-btn-primary site-btn-sm mt-5">
                  {t("Telefononi", "Call")} {business.phone}
                </a>
              ) : null}
            </div>
          ) : (
            <BookingWizard
              slug={business.slug}
              business={{
                name: business.name,
                currency: business.currency,
                timezone: business.timezone,
                maxAdvanceDays: business.maxAdvanceDays,
                minNoticeHours: business.minNoticeHours,
                autoConfirm: business.autoConfirm,
                phone: business.phone,
                address: business.address,
                city: business.city,
              }}
              services={services.map((service) => ({
                id: service.id,
                name: service.name,
                description: service.description,
                priceCents: service.priceCents,
                durationMinutes: service.durationMinutes,
                imageUrl: service.imageUrl,
                categoryId: service.categoryId,
                categoryName: service.categoryName,
              }))}
              categories={categories.map((category) => ({ id: category.id, name: category.name }))}
              staff={staff.map((member) => ({
                id: member.id,
                name: member.name,
                role: member.role,
                imageUrl: member.imageUrl,
                serviceIds: member.serviceIds,
              }))}
              hours={hours.map((entry) => ({
                dayOfWeek: entry.dayOfWeek,
                isClosed: entry.isClosed,
                openTime: entry.openTime,
                closeTime: entry.closeTime,
              }))}
              closedDates={closedDates}
              initialServiceId={Number.isInteger(parsedService) && parsedService > 0 ? parsedService : null}
              initialStaffId={Number.isInteger(parsedStaff) && parsedStaff > 0 ? parsedStaff : null}
            />
          )}
          <p className="mt-8 text-center text-xs site-muted">
            {t("Preferoni të bisedoni me një person?", "Prefer to talk to a person?")}{" "}
            <a href={`${base}/about`} className="site-link">
              {t("Njihuni me ekipin", "Meet the team")}
            </a>{" "}
            {t("ose", "or")}{" "}
            <a href={phoneHref(business.phone)} className="site-link">
              {t("telefononi studion", "call the studio")}
            </a>
            {t(". Rezervimin mund ta anuloni ose kërkoni riplanifikim më vonë nga", ". You can cancel or request a reschedule later from")}{" "}
            <a href={`${base}/manage`} className="site-link">
              {t("Menaxho rezervimin", "Manage a booking")}
            </a>
            .
          </p>
        </div>
      </section>
    </>
  );
}
