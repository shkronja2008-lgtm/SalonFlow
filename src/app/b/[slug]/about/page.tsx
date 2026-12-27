import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getBusinessBySlug, getServices, getStaff } from "@/lib/businesses";
import { initials, phoneHref } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import {
  IconArrowRight,
  IconCalendar,
  IconCheckCircle,
  IconHeart,
  IconPhone,
  IconSparkles,
  IconUsers,
} from "@/components/icons";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const business = getBusinessBySlug((await params).slug);
  const { t } = await getI18n();
  return {
    title: t("Rreth nesh dhe ekipi", "About Us & Team"),
    description: t(
      `Historia, filozofia dhe ekipi pas ${business?.name ?? "studios tonë"}.`,
      `The story, philosophy and team behind ${business?.name ?? "our studio"}.`,
    ),
  };
}

export default async function AboutPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { t } = await getI18n();
  const business = getBusinessBySlug(slug);
  if (!business) notFound();

  const base = `/b/${business.slug}`;
  const team = getStaff(business.id, { activeOnly: true });
  const services = getServices(business.id, { activeOnly: true });
  const serviceNames = new Map(services.map((service) => [service.id, service.name]));
  const paragraphs = (business.aboutText || business.intro || business.tagline)
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);

  return (
    <>
      <section className="relative overflow-hidden border-b border-[var(--_line)]" style={{ backgroundColor: "var(--brand-surface)" }}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full opacity-20"
          style={{ backgroundColor: "var(--brand-accent)" }}
        />
        <div className="site-container relative py-14 sm:py-20">
          <div className="max-w-3xl">
            <p className="site-eyebrow">{t("Rreth nesh", "About us")}</p>
            <h1 className="site-heading mt-4 text-[2.5rem] sm:text-[3.3rem]">
              {business.aboutTitle || `${t("Historia pas", "The story behind")} ${business.name}`}
            </h1>
            <p className="mt-4 max-w-2xl text-[1.02rem] leading-relaxed site-muted">{business.tagline}</p>
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-24">
        <div className="site-container grid items-start gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16">
          <div className="relative">
            <div
              aria-hidden="true"
              className="absolute -bottom-5 -left-5 hidden h-44 w-44 rounded-[2rem] sm:block"
              style={{ backgroundColor: "var(--brand-accent)", opacity: 0.28 }}
            />
            <div className="site-card relative overflow-hidden p-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={business.aboutImage || "/images/about-studio-belle.webp"}
                alt={`${t("Brenda", "Inside")} ${business.name}`}
                className="aspect-[4/5] w-full rounded-[1.1rem] object-cover"
              />
            </div>
          </div>

          <div>
            <p className="site-eyebrow">{t("Historia jonë", "Our story")}</p>
            <div className="mt-5 space-y-5 text-[0.98rem] leading-relaxed site-muted">
              {paragraphs.length > 0 ? (
                paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)
              ) : (
                <p>{business.intro}</p>
              )}
            </div>

            <div className="mt-9 grid grid-cols-3 gap-4 border-t border-[var(--_line)] pt-7">
              <div>
                <p className="font-serif text-3xl font-semibold">{team.length}</p>
                <p className="mt-1 text-[0.7rem] font-bold tracking-[0.12em] uppercase site-muted">{t("Specialistë", "Specialists")}</p>
              </div>
              <div>
                <p className="font-serif text-3xl font-semibold">{services.length}</p>
                <p className="mt-1 text-[0.7rem] font-bold tracking-[0.12em] uppercase site-muted">{t("Shërbime", "Services")}</p>
              </div>
              <div>
                <p className="font-serif text-3xl font-semibold">{business.city}</p>
                <p className="mt-1 text-[0.7rem] font-bold tracking-[0.12em] uppercase site-muted">{t("Qyteti", "Home")}</p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={`${base}/book`} className="site-btn site-btn-primary">
                <IconCalendar className="h-4 w-4" />
                {t("Rezervo termin", "Book an appointment")}
              </Link>
              <Link href={`${base}/services`} className="site-btn site-btn-outline">
                {t("Shiko shërbimet", "See services")}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {business.philosophy || business.experienceText ? (
        <section className="py-16 sm:py-24" style={{ backgroundColor: "var(--brand-surface)" }}>
          <div className="site-container">
            <div className="mx-auto max-w-2xl text-center">
              <p className="site-eyebrow justify-center">{t("Çfarë na udhëheq", "What guides us")}</p>
              <h2 className="site-heading mt-4 text-[2.1rem] sm:text-[2.7rem]">{t("Kujdes në çdo detaj", "Care in every detail")}</h2>
            </div>
            <div className="mt-11 grid gap-6 md:grid-cols-2">
              {business.philosophy ? (
                <article className="site-card p-7 sm:p-8">
                  <span
                    className="inline-flex h-12 w-12 items-center justify-center rounded-2xl text-white"
                    style={{ backgroundColor: "var(--brand-primary)" }}
                  >
                    <IconHeart className="h-5 w-5" />
                  </span>
                  <h3 className="site-heading mt-5 text-[1.75rem]">{t("Filozofia jonë", "Our philosophy")}</h3>
                  <p className="mt-3 text-[0.96rem] leading-relaxed whitespace-pre-line site-muted">
                    {business.philosophy}
                  </p>
                </article>
              ) : null}
              {business.experienceText ? (
                <article className="site-card p-7 sm:p-8">
                  <span
                    className="inline-flex h-12 w-12 items-center justify-center rounded-2xl"
                    style={{ backgroundColor: "var(--_tint-strong)" }}
                  >
                    <IconSparkles className="h-5 w-5" />
                  </span>
                  <h3 className="site-heading mt-5 text-[1.75rem]">{t("Përvojë dhe specializim", "Experience & specialisation")}</h3>
                  <p className="mt-3 text-[0.96rem] leading-relaxed whitespace-pre-line site-muted">
                    {business.experienceText}
                  </p>
                </article>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      <section className="py-16 sm:py-24">
        <div className="site-container">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl">
              <p className="site-eyebrow">{t("Njihuni me ekipin", "Meet the team")}</p>
              <h2 className="site-heading mt-4 text-[2.1rem] sm:text-[2.7rem]">{t("Njerëzit pas shkëlqimit tuaj", "The people behind your glow")}</h2>
              <p className="mt-3 text-sm leading-relaxed site-muted">
                {t(
                  "Çdo specialist ka orarin dhe shërbimet e veta, kështu që mund të zgjidhni personin që e adhuroni — ose lërini ne t’ju çojmë te eksperti i parë i lirë.",
                  "Every specialist has their own schedule and set of services, so you can pick the person whose craft you love — or let us match you with the first available expert.",
                )}
              </p>
            </div>
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[var(--_line-strong)] px-3.5 py-1.5 text-xs font-bold site-muted">
              <IconUsers className="h-3.5 w-3.5" /> {team.length} {team.length === 1 ? t("specialist", "specialist") : t("specialistë", "specialists")}
            </span>
          </div>

          {team.length === 0 ? (
            <div className="site-panel mt-10 px-6 py-14 text-center">
              <p className="text-sm site-muted">
                {t("Profilet e ekipit po përditësohen. Ju lutemi na kontaktoni për detaje.", "Team profiles are being updated. Please contact us for details.")}
              </p>
            </div>
          ) : (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {team.map((member) => {
                const memberServices = member.serviceIds
                  .map((id) => serviceNames.get(id))
                  .filter((name): name is string => Boolean(name));
                return (
                  <article key={member.id} className="site-card flex flex-col overflow-hidden">
                    <div className="relative aspect-[4/4.4] overflow-hidden" style={{ backgroundColor: "var(--_tint-strong)" }}>
                      {member.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={member.imageUrl} alt={member.name} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-serif text-5xl font-semibold opacity-50">
                          {initials(member.name)}
                        </div>
                      )}
                      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/55 to-transparent" />
                    </div>
                    <div className="flex flex-1 flex-col p-6">
                      <h3 className="site-heading text-[1.65rem]">{member.name}</h3>
                      {member.role ? (
                        <p className="mt-1 text-[0.7rem] font-bold tracking-[0.14em] uppercase site-muted">
                          {member.role}
                        </p>
                      ) : null}
                      {member.bio ? (
                        <p className="mt-3 text-sm leading-relaxed site-muted">{member.bio}</p>
                      ) : null}
                      {memberServices.length > 0 ? (
                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {memberServices.map((name) => (
                            <span key={name} className="site-chip !text-[0.66rem]">
                              {name}
                            </span>
                          ))}
                        </div>
                      ) : null}
                      <div className="mt-auto pt-5">
                        <Link
                          href={`${base}/book?staff=${member.id}`}
                          className="site-btn site-btn-outline site-btn-sm w-full"
                        >
                          {t("Rezervo me", "Book with")} {member.name.split(/\s+/)[0]}
                          <IconArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="pb-16 sm:pb-24">
        <div className="site-container">
          <div
            className="flex flex-col items-center justify-between gap-5 rounded-[1.75rem] p-7 sm:flex-row sm:p-9"
            style={{ backgroundColor: "var(--_tint-strong)" }}
          >
            <div>
              <p className="site-eyebrow">{t("Na vizitoni", "Visit us")}</p>
              <h2 className="site-heading mt-3 text-[1.8rem] sm:text-[2.1rem]">
                {business.address}, {business.city}
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed site-muted">
                {t(
                  "Pyetje para rezervimit? Telefononi, dërgoni email ose na shkruani një mesazh — me kënaqësi do t’ju ndihmojmë të zgjidhni shërbimin dhe specialistin e duhur.",
                  "Questions before booking? Call, email or send us a message — we are happy to help you choose the right service and specialist.",
                )}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              {business.phone ? (
                <a href={phoneHref(business.phone)} className="site-btn site-btn-primary">
                  <IconPhone className="h-4 w-4" />
                  {t("Na telefononi", "Call us")}
                </a>
              ) : null}
              <Link href={`${base}/book`} className="site-btn site-btn-outline">
                <IconCheckCircle className="h-4 w-4" />
                {t("Rezervo online", "Book online")}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
