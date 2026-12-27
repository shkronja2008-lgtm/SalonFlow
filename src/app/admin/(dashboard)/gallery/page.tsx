import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { getGalleryItems } from "@/lib/businesses";
import { GalleryClient } from "@/components/admin/GalleryClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Gallery · Admin",
  robots: { index: false, follow: false },
};

export default async function AdminGalleryPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const { business } = session;
  const items = getGalleryItems(business.id);

  return <GalleryClient items={items} />;
}
