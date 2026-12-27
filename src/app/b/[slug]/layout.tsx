import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBusinessBySlug, getBusinessHours } from "@/lib/businesses";
import { themeVars } from "@/lib/theme";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const business = getBusinessBySlug(slug);
  if (!business) return { title: "Business not found" };
  const description = business.tagline || business.intro.slice(0, 155);
  return {
    title: { default: `${business.name} — ${business.businessType}`, template: `%s · ${business.name}` },
    description,
    openGraph: {
      title: `${business.name} — ${business.businessType}`,
      description,
      type: "website",
    },
    twitter: { card: "summary_large_image", title: business.name, description },
  };
}

export default async function BusinessLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const business = getBusinessBySlug(slug);
  if (!business) notFound();
  const hours = getBusinessHours(business.id);

  // A <section> root rather than <div>: extensions that prepend <div> widgets to <body>
  // would otherwise be mistaken for this element by React's tag-based hydration.
  return (
    <section className="site-ui" style={themeVars(business)}>
      <SiteHeader
        slug={business.slug}
        name={business.name}
        businessType={business.businessType}
        logoImage={business.logoImage}
        phone={business.phone}
        address={business.address}
        city={business.city}
      />
      <main className="flex-1">{children}</main>
      <SiteFooter business={business} hours={hours} />
    </section>
  );
}
