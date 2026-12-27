import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { getTestimonials } from "@/lib/businesses";
import { TestimonialsClient } from "@/components/admin/TestimonialsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reviews · Admin",
  robots: { index: false, follow: false },
};

export default async function AdminTestimonialsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const { business } = session;
  const items = getTestimonials(business.id);

  return <TestimonialsClient items={items} />;
}
