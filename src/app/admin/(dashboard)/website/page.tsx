import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { getBusinessHours, getClosedDates } from "@/lib/businesses";
import { WebsiteClient } from "@/components/admin/WebsiteClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Website · Admin",
  robots: { index: false, follow: false },
};

export default async function AdminWebsitePage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const { business } = session;

  return (
    <WebsiteClient
      business={business}
      hours={getBusinessHours(business.id)}
      closedDates={getClosedDates(business.id)}
    />
  );
}
