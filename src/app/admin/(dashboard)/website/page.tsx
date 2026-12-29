import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { getBusinessHours, getClosedDates, getParkingLocations } from "@/lib/businesses";
import { WebsiteClient } from "@/components/admin/WebsiteClient";
import { getI18n } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Faqja · Admin", "Website · Admin"), robots: { index: false, follow: false } };
}

export default async function AdminWebsitePage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const { business } = session;

  return (
    <WebsiteClient
      business={business}
      hours={getBusinessHours(business.id)}
      closedDates={getClosedDates(business.id)}
      parking={getParkingLocations(business.id)}
    />
  );
}
