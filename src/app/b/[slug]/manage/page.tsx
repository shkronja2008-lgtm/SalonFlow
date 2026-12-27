import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getBusinessBySlug } from "@/lib/businesses";
import { ManageLookup } from "@/components/site/ManageLookup";
import { phoneHref } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const business = getBusinessBySlug((await params).slug);
  const { t } = await getI18n();
  return {
    title: t("Menaxho rezervimin", "Manage a Booking"),
    description: t(
      `Gjeni, anuloni ose riplanifikoni një takim në ${business?.name ?? "studion tonë"}.`,
      `Find, cancel or reschedule an appointment at ${business?.name ?? "the studio"}.`,
    ),
  };
}

export default async function ManagePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { t } = await getI18n();
  const business = getBusinessBySlug(slug);
  if (!business) notFound();

  return (
    <>
      <section className="border-b border-[var(--_line)]" style={{ backgroundColor: "var(--brand-surface)" }}>
        <div className="site-container py-12 sm:py-16">
          <div className="mx-auto max-w-2xl text-center">
            <p className="site-eyebrow justify-center">{t("Menaxho rezervimin", "Manage a booking")}</p>
            <h1 className="site-heading mt-4 text-[2.4rem] sm:text-[3rem]">{t("Duhet të anuloni ose të riplanifikoni?", "Need to cancel or reschedule?")}</h1>
            <p className="mt-4 text-sm leading-relaxed site-muted sm:text-base">
              {t(
                "Mund të shikoni, anuloni ose kërkoni një datë dhe orar të re për çdo takim në",
                "You can view, cancel or request a new date and time for any appointment at",
              )}{" "}
              {business.name}{" "}
              {t(
                "— nuk nevojitet llogari, vetëm referenca e rezervimit dhe emaili juaj.",
                "— no account needed, just your booking reference and email.",
              )}
            </p>
          </div>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="site-container">
          <ManageLookup slug={business.slug} />
          <p className="mt-8 text-center text-xs site-muted">
            {t("Takim brenda orëve të ardhshme?", "Appointment within the next few hours?")}{" "}
            {business.phone ? (
              <a href={phoneHref(business.phone)} className="site-link">
                {t("Na telefononi në", "Call us on")} {business.phone}
              </a>
            ) : (
              t("Ju lutemi kontaktoni studion drejtpërdrejt", "Please contact the studio directly")
            )}{" "}
            {t("që t’ju ndihmojmë menjëherë.", "so we can help right away.")}
          </p>
        </div>
      </section>
    </>
  );
}
