import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getBusinessBySlug, getCategories, getServices, getStaff } from "@/lib/businesses";
import { ServiceCatalog } from "@/components/site/ServiceCatalog";
import { IconCalendar, IconPhone } from "@/components/icons";
import { phoneHref } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const business = getBusinessBySlug((await params).slug);
  const { t } = await getI18n();
  return {
    title: t("Shërbimet dhe çmimet", "Services & Prices"),
    description: t(
      `Shërbimet, çmimet dhe kohëzgjatjet në ${business?.name ?? "studion tonë"}.`,
      `Services, prices and durations at ${business?.name ?? "the studio"}.`,
    ),
  };
}

export default async function ServicesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { t } = await getI18n();
  const business = getBusinessBySlug(slug);
  if (!business) notFound();

  const base = `/b/${business.slug}`;
  const services = getServices(business.id, { activeOnly: true });
  const categories = getCategories(business.id);
  const staff = getStaff(business.id, { activeOnly: true });
  const staffOptions = staff.map((member) => ({ id: member.id, name: member.name, serviceIds: member.serviceIds }));

  return (
    <>
      <section className="relative overflow-hidden border-b border-[var(--_line)]" style={{ backgroundColor: "var(--brand-surface)" }}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-20 h-80 w-80 rounded-full opacity-20"
          style={{ backgroundColor: "var(--brand-accent)" }}
        />
        <div className="site-container relative py-14 sm:py-20">
          <div className="max-w-2xl">
            <p className="site-eyebrow">{t("Shërbimet dhe lista e çmimeve", "Services & price list")}</p>
            <h1 className="site-heading mt-4 text-[2.5rem] sm:text-[3.3rem]">
              {t("Gjithçka në menu, në një vend", "Everything on the menu, in one place")}
            </h1>
            <p className="mt-4 text-[0.98rem] leading-relaxed site-muted">
              {t(
                "Shfletoni sipas kategorive, kontrolloni çmimet dhe kohëzgjatjet, më pas rezervoni trajtimin që ju përshtatet. Çdo takim konfirmohet kundrejt disponueshmërisë reale.",
                "Browse by category, check prices and durations, then book the treatment that feels right. Every appointment is confirmed against real availability.",
              )}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href={`${base}/book`} className="site-btn site-btn-primary">
                <IconCalendar className="h-4 w-4" />
                {t("Rezervo termin", "Book an appointment")}
              </Link>
              {business.phone ? (
                <a href={phoneHref(business.phone)} className="site-btn site-btn-outline">
                  <IconPhone className="h-4 w-4" />
                  {t("Bëni një pyetje", "Ask a question")}
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="site-container">
          {services.length === 0 ? (
            <div className="site-panel px-6 py-16 text-center">
              <h2 className="site-heading text-2xl">{t("Menuja po përditësohet", "The menu is being refreshed")}</h2>
              <p className="mt-2 text-sm site-muted">
                {t(
                  "Ekipi ynë po përditëson listën e shërbimeve. Ju lutemi na telefononi dhe do t’ju ndihmojmë të zgjidhni.",
                  "Our team is updating the service list. Please call us and we will help you choose.",
                )}
              </p>
            </div>
          ) : (
            <ServiceCatalog
              slug={business.slug}
              currency={business.currency}
              categories={categories}
              services={services}
              staffOptions={staffOptions}
            />
          )}

          <div
            className="mt-16 flex flex-col items-center justify-between gap-5 rounded-[1.75rem] p-7 sm:flex-row sm:p-9"
            style={{ backgroundColor: "var(--_tint-strong)" }}
          >
            <div>
              <h2 className="site-heading text-[1.75rem] sm:text-[2rem]">{t("Nuk jeni të sigurt cilin shërbim të zgjidhni?", "Not sure which service to pick?")}</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed site-muted">
                {t(
                  "Na tregoni çfarë keni në mendje dhe do t’ju rekomandojmë trajtimin, kohëzgjatjen dhe specialistin e duhur. Çmimet janë në",
                  "Tell us what you have in mind and we will recommend the right treatment, duration and specialist. Prices are listed in",
                )}{" "}
                {business.currency}
                {t("; pagesa bëhet në studio.", "; payment is taken at the studio.")}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link href={`${base}/book`} className="site-btn site-btn-primary">
                {t("Rezervo termin", "Book an appointment")}
              </Link>
              {business.phone ? (
                <a href={phoneHref(business.phone)} className="site-btn site-btn-outline">
                  {t("Na telefononi", "Call us")}
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
