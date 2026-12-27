import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getBusinessBySlug } from "@/lib/businesses";
import { ManageLookup } from "@/components/site/ManageLookup";
import { phoneHref } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const business = getBusinessBySlug((await params).slug);
  return {
    title: "Manage a Booking",
    description: `Find, cancel or reschedule an appointment at ${business?.name ?? "the studio"}.`,
  };
}

export default async function ManagePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const business = getBusinessBySlug(slug);
  if (!business) notFound();

  return (
    <>
      <section className="border-b border-[var(--_line)]" style={{ backgroundColor: "var(--brand-surface)" }}>
        <div className="site-container py-12 sm:py-16">
          <div className="mx-auto max-w-2xl text-center">
            <p className="site-eyebrow justify-center">Manage a booking</p>
            <h1 className="site-heading mt-4 text-[2.4rem] sm:text-[3rem]">Need to cancel or reschedule?</h1>
            <p className="mt-4 text-sm leading-relaxed site-muted sm:text-base">
              You can view, cancel or request a new date and time for any appointment at {business.name} — no account
              needed, just your booking reference and email.
            </p>
          </div>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="site-container">
          <ManageLookup slug={business.slug} />
          <p className="mt-8 text-center text-xs site-muted">
            Appointment within the next few hours?{" "}
            {business.phone ? (
              <a href={phoneHref(business.phone)} className="site-link">
                Call us on {business.phone}
              </a>
            ) : (
              "Please contact the studio directly"
            )}{" "}
            so we can help right away.
          </p>
        </div>
      </section>
    </>
  );
}
