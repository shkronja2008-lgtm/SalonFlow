import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { getTestimonials } from "@/lib/businesses";
import { TestimonialsClient } from "@/components/admin/TestimonialsClient";
import { getI18n } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Vlerësimet · Admin", "Reviews · Admin"), robots: { index: false, follow: false } };
}

export default async function AdminTestimonialsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const { business } = session;
  const items = getTestimonials(business.id);

  return <TestimonialsClient items={items} />;
}
