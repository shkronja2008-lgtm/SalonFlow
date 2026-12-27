import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getBusinessBySlug, getGalleryItems } from "@/lib/businesses";
import { GalleryGrid } from "@/components/site/GalleryGrid";
import { IconCalendar, IconImage } from "@/components/icons";
import { getI18n } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const business = getBusinessBySlug((await params).slug);
  const { t } = await getI18n();
  return {
    title: t("Galeria — Punimet tona", "Gallery — Our Work"),
    description: t(
      `Thonj, prerje flokësh, ngjyra, stilim dhe trajtime nga ${business?.name ?? "studioja jonë"}.`,
      `Nails, haircuts, colour, styling and treatments from ${business?.name ?? "our studio"}.`,
    ),
  };
}

export default async function GalleryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { t } = await getI18n();
  const business = getBusinessBySlug(slug);
  if (!business) notFound();
  const items = getGalleryItems(business.id);
  const base = `/b/${business.slug}`;

  return (
    <>
      <section className="relative overflow-hidden border-b border-[var(--_line)]" style={{ backgroundColor: "var(--brand-surface)" }}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full opacity-20"
          style={{ backgroundColor: "var(--brand-accent)" }}
        />
        <div className="site-container relative py-14 sm:py-20">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="site-eyebrow">{t("Galeria · Punimet tona", "Gallery · Our work")}</p>
              <h1 className="site-heading mt-4 text-[2.5rem] sm:text-[3.3rem]">{t("Të freskëta nga studioja", "Fresh from the studio")}</h1>
              <p className="mt-4 text-[0.98rem] leading-relaxed site-muted">
                {t(
                  "Një përzgjedhje e kujdesshme e thonjve, prerjeve, ngjyrave, stilimit dhe trajtimeve të fundit. Klikoni çdo foto për ta parë në madhësi të plotë ose filtroni sipas llojit të pamjes që kërkoni.",
                  "A curated look at recent nails, cuts, colour, styling and treatments. Tap any photo to view it full size, or filter by the kind of look you are after.",
                )}
              </p>
            </div>
            <Link href={`${base}/book`} className="site-btn site-btn-primary shrink-0">
              <IconCalendar className="h-4 w-4" />
              {t("Rezervo pamjen tënde", "Book a look")}
            </Link>
          </div>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="site-container">
          {items.length === 0 ? (
            <div className="site-panel flex flex-col items-center px-6 py-16 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full" style={{ backgroundColor: "var(--_tint-strong)" }}>
                <IconImage className="h-5 w-5" />
              </span>
              <h2 className="site-heading mt-4 text-2xl">{t("Galeria po përzgjidhet", "The gallery is being curated")}</h2>
              <p className="mt-2 max-w-sm text-sm site-muted">
                {t(
                  "Fotot e reja janë rrugës. Ndërkohë, shfletoni shërbimet tona dhe rezervoni vizitën tuaj.",
                  "New photos are on their way. In the meantime, explore our services and book your visit.",
                )}
              </p>
              <Link href={`${base}/services`} className="site-btn site-btn-primary site-btn-sm mt-5">
                {t("Shfleto shërbimet", "Explore services")}
              </Link>
            </div>
          ) : (
            <GalleryGrid items={items} />
          )}

          <div
            className="mt-16 flex flex-col items-center justify-between gap-5 rounded-[1.75rem] p-7 sm:flex-row sm:p-9"
            style={{ backgroundColor: "var(--brand-primary)" }}
          >
            <div className="text-white">
              <h2 className="font-serif text-[1.8rem] leading-tight font-semibold sm:text-[2.1rem]">
                {t("Gjetët një pamje që ju pëlqen?", "Found a look you love?")}
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/80">
                {t(
                  "Sillni një pamje ekrani në takimin tuaj ose na tregoni cila foto e galerisë ju frymëzoi kur rezervoni.",
                  "Bring a screenshot to your appointment, or tell us which gallery photo inspired you when you book.",
                )}
              </p>
            </div>
            <Link href={`${base}/book`} className="site-btn site-btn-accent shrink-0">
              <IconCalendar className="h-4 w-4" />
              {t("Rezervo termin", "Book an appointment")}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
