import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { getGalleryItems } from "@/lib/businesses";
import { GalleryClient } from "@/components/admin/GalleryClient";
import { getI18n } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Galeria · Admin", "Gallery · Admin"), robots: { index: false, follow: false } };
}

export default async function AdminGalleryPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const { business } = session;
  const items = getGalleryItems(business.id);

  return <GalleryClient items={items} />;
}
