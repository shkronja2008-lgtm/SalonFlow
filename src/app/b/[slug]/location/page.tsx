import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getBusinessBySlug, getParkingLocations } from "@/lib/businesses";
import { LocationExplorer } from "@/components/site/LocationExplorer";
import { IconCalendar } from "@/components/icons";
import { getI18n } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const business = getBusinessBySlug((await params).slug);
  const { t } = await getI18n();
  return {
    title: t("Lokacioni & parkingu — Gjej nesh", "Location & parking — Find us"),
    description: t(
      `Adresa, harta interaktive, drejtimet dhe parkingjet pranë ${business?.name ?? "studios sonë"}.`,
      `Address, interactive map, directions and parking near ${business?.name ?? "our studio"}.`,
    ),
  };
}

export default async function LocationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { t } = await getI18n();
  const business = getBusinessBySlug(slug);
  if (!business) notFound();
  const parking = getParkingLocations(business.id);
  const base = `/b/${business.slug}`;

  return (
    <>
      <section
        className="relative overflow-hidden border-b border-[var(--_line)]"
        style={{ backgroundColor: "var(--brand-surface)" }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -bottom-32 h-80 w-80 rounded-full opacity-20"
          style={{ backgroundColor: "var(--brand-accent)" }}
        />
        <div className="site-container relative py-14 sm:py-20">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="site-eyebrow">{t("Lokacioni & parkingu · Gjej nesh", "Location & parking · Find us")}</p>
              <h1 className="site-heading mt-4 text-[2.5rem] sm:text-[3.3rem]">{t("Si të na gjeni", "How to find us")}</h1>
              <p className="mt-4 text-[0.98rem] leading-relaxed site-muted">
                {t(
                  "Adresa e plotë, harta interaktive, udhëzimet për drejtim dhe gjithçka që duhet të dini për parkimin para se të mbërrini — parkimi privat dhe parkingjet publike pranë studios, me distancat në këmbë.",
                  "Our full address, an interactive map, directions and everything you need to know about parking before you arrive — private parking and public car parks near the studio, with walking distances.",
                )}
              </p>
            </div>
            <Link href={`${base}/book`} className="site-btn site-btn-primary shrink-0">
              <IconCalendar className="h-4 w-4" />
              {t("Rezervo termin", "Book an appointment")}
            </Link>
          </div>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="site-container">
          <LocationExplorer
            salon={{
              name: business.name,
              address: business.address,
              city: business.city,
              mapsUrl: business.mapsUrl,
              phone: business.phone,
              lat: business.locationLat,
              lng: business.locationLng,
              image: business.locationImage,
              notes: business.locationNotes,
              privateParking: business.privateParking,
              privateParkingSpaces: business.privateParkingSpaces,
              privateParkingNotes: business.privateParkingNotes,
            }}
            parking={parking.map((spot) => ({
              id: spot.id,
              name: spot.name,
              address: spot.address,
              description: spot.description,
              lat: spot.lat,
              lng: spot.lng,
              priceInfo: spot.priceInfo,
              isFree: spot.isFree,
              availability: spot.availability,
              restrictions: spot.restrictions,
              imageUrl: spot.imageUrl,
              isDemo: spot.isDemo,
            }))}
          />

          <div
            className="mt-16 flex flex-col items-center justify-between gap-5 rounded-[1.75rem] p-7 sm:flex-row sm:p-9"
            style={{ backgroundColor: "var(--brand-primary)" }}
          >
            <div className="text-white">
              <h2 className="font-serif text-[1.8rem] leading-tight font-semibold sm:text-[2.1rem]">
                {t("Gati për vizitën tuaj?", "Ready for your visit?")}
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/80">
                {t(
                  "Rezervoni termin online dhe mbërrini pa stres — çdo gjë që duhet për të na gjetur dhe për të parkuar është më sipër.",
                  "Book your appointment online and arrive stress-free — everything you need to find us and park is right above.",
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
