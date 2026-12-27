import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { getCategories, getServices, getStaff } from "@/lib/businesses";
import { ServicesClient } from "@/components/admin/ServicesClient";
import { getI18n } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Shërbimet · Admin", "Services · Admin"), robots: { index: false, follow: false } };
}

export default async function AdminServicesPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const { business } = session;

  const categories = getCategories(business.id);
  const staff = getStaff(business.id);
  const services = getServices(business.id).map((service) => ({
    ...service,
    staffIds: staff.filter((member) => member.serviceIds.includes(service.id)).map((member) => member.id),
  }));

  return (
    <ServicesClient
      currency={business.currency}
      categories={categories}
      services={services}
      staff={staff.map((member) => ({ id: member.id, name: member.name, isActive: member.isActive }))}
    />
  );
}
