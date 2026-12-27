import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getBusinessBySlug, getServiceById } from "@/lib/businesses";
import { getBookingByToken } from "@/lib/bookings";
import { BookingManager } from "@/components/site/BookingManager";
import { IconAlert, IconArrowRight } from "@/components/icons";
import { getI18n } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Menaxho rezervimin", "Manage Booking"), robots: { index: false, follow: false } };
}

export default async function ManageBookingPage({
  params,
}: {
  params: Promise<{ slug: string; token: string }>;
}) {
  const { slug, token } = await params;
  const { t } = await getI18n();
  const business = getBusinessBySlug(slug);
  if (!business) notFound();
  const base = `/b/${business.slug}`;
  const booking = getBookingByToken(business.id, token);

  if (!booking) {
    return (
      <section className="py-16 sm:py-24">
        <div className="site-container">
          <div className="site-panel mx-auto max-w-lg px-6 py-12 text-center sm:px-10">
            <span
              className="mx-auto flex h-14 w-14 items-center justify-center rounded-full"
              style={{ backgroundColor: "var(--_tint-strong)" }}
            >
              <IconAlert className="h-6 w-6" />
            </span>
            <h1 className="site-heading mt-5 text-[2rem]">{t("Lidhja e rezervimit nuk u gjet", "Booking link not found")}</h1>
            <p className="mt-3 text-sm leading-relaxed site-muted">
              {t(
                "Kjo lidhje menaxhimi është e pavlefshme ose ka skaduar. Nëse keni referencën e rezervimit dhe emailin me të cilin rezervuat, mund ta gjeni rezervimin më poshtë.",
                "This management link is invalid or has expired. If you have your booking reference and the email you booked with, you can find your booking below.",
              )}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
              <Link href={`${base}/manage`} className="site-btn site-btn-primary site-btn-sm">
                {t("Gjej rezervimin tim", "Find my booking")} <IconArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link href={base} className="site-btn site-btn-outline site-btn-sm">
                {t("Kthehu te faqja", "Back to website")}
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const service = booking.serviceId ? getServiceById(business.id, booking.serviceId) : null;
  const serviceBookable = Boolean(service && service.isActive);

  return (
    <>
      <section className="border-b border-[var(--_line)]" style={{ backgroundColor: "var(--brand-surface)" }}>
        <div className="site-container py-10 sm:py-14">
          <Link href={base} className="text-xs font-bold tracking-[0.06em] site-muted hover:underline">
            ← {t("Kthehu te", "Back to")} {business.name}
          </Link>
          <p className="site-eyebrow mt-5">{t("Menaxho rezervimin tënd", "Manage your booking")}</p>
          <h1 className="site-heading mt-3 text-[2.4rem] sm:text-[3rem]">{t("Detajet e takimit tuaj", "Your appointment details")}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed site-muted">
            {t(
              "Kontrolloni takimin, kërkoni një datë ose orar tjetër, ose anuloni. Ndryshimet dërgohen drejtpërdrejt te",
              "Check your appointment, request another date or time, or cancel. Changes are sent straight to",
            )}{" "}
            {business.name}.{" "}
            {t(
              "Mbani këtë lidhje private për vete — kushdo që e ka mund ta menaxhojë këtë rezervim.",
              "Keep this private link to yourself — anyone with it can manage this booking.",
            )}
          </p>
        </div>
      </section>

      <section className="py-10 sm:py-14">
        <div className="site-container">
          <BookingManager
            slug={business.slug}
            token={token}
            business={{
              name: business.name,
              currency: business.currency,
              timezone: business.timezone,
              phone: business.phone,
              email: business.email,
              address: business.address,
              city: business.city,
              mapsUrl: business.mapsUrl,
              maxAdvanceDays: business.maxAdvanceDays,
              minNoticeHours: business.minNoticeHours,
            }}
            booking={booking}
            serviceBookable={serviceBookable}
          />
        </div>
      </section>
    </>
  );
}
