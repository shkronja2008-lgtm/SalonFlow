import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { getBusinessHours, getServices, getStaff } from "@/lib/businesses";
import { nowInTimeZone } from "@/lib/format";
import { StaffClient } from "@/components/admin/StaffClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Team · Admin",
  robots: { index: false, follow: false },
};

export default async function AdminStaffPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const { business } = session;

  const staff = getStaff(business.id);
  const services = getServices(business.id).map((service) => ({
    id: service.id,
    name: service.name,
    categoryName: service.categoryName,
    isActive: service.isActive,
  }));
  const businessHours = getBusinessHours(business.id);
  const today = nowInTimeZone(business.timezone).date;

  return <StaffClient staff={staff} services={services} businessHours={businessHours} today={today} />;
}
