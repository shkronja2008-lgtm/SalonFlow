import Link from "next/link";
import { getI18n } from "@/lib/i18n-server";
import { LangSwitcher } from "@/components/LangSwitcher";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <main className="flex min-h-screen items-center justify-center bg-linen px-6 py-16 text-ink">
      <div className="max-w-md text-center">
        <p className="text-[0.7rem] font-bold tracking-[0.24em] text-caramel-deep uppercase">{t("Faqja nuk u gjet", "Page not found")}</p>
        <h1 className="mt-4 font-serif text-5xl font-semibold text-ink">{t("Kjo faqe mori ditë pushimi.", "This page took the day off.")}</h1>
        <p className="mt-4 text-sm leading-relaxed text-taupe">
          {t(
            "Faqja që kërkoni nuk ekziston, ose lidhja e biznesit ka ndryshuar.",
            "The page you are looking for does not exist, or the business link has changed.",
          )}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="admin-btn admin-btn-primary">
            {t("Kthehu te SalonFlow", "Back to SalonFlow")}
          </Link>
          <Link href="/admin/login" className="admin-btn admin-btn-secondary">
            {t("Hyrje për admin", "Admin sign in")}
          </Link>
        </div>
        <div className="mt-8 flex justify-center text-taupe">
          <LangSwitcher />
        </div>
      </div>
    </main>
  );
}
