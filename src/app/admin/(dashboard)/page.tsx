import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { getDashboardSummary } from "@/lib/bookings";
import { OverviewClient } from "@/components/admin/OverviewClient";
import { getI18n } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Përmbledhje · Admin", "Overview · Admin"), robots: { index: false, follow: false } };
}

export default async function AdminOverviewPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const { business } = session;
  const summary = getDashboardSummary(business);

  return (
    <OverviewClient
      business={{
        id: business.id,
        name: business.name,
        slug: business.slug,
        timezone: business.timezone,
        currency: business.currency,
        autoConfirm: business.autoConfirm,
      }}
      summary={summary}
    />
  );
}
