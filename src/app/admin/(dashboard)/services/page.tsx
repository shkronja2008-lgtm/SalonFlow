import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { getCategories, getServices, getStaff } from "@/lib/businesses";
import { ServicesClient } from "@/components/admin/ServicesClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Services · Admin",
  robots: { index: false, follow: false },
};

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
