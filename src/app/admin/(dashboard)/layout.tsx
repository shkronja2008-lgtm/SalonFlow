import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getAdminSession } from "@/lib/auth";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminDashboardLayout({ children }: { children: ReactNode }) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const { user, business } = session;

  return (
    <AdminShell
      user={{ name: user.name, email: user.email, role: user.role }}
      business={{
        name: business.name,
        slug: business.slug,
        businessType: business.businessType,
        logoImage: business.logoImage,
        isDemo: business.isDemo,
      }}
    >
      {children}
    </AdminShell>
  );
}
