import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getAdminSession, safeAdminRedirect } from "@/lib/auth";
import { LoginForm } from "@/components/admin/LoginForm";
import { IconCalendar, IconGrid, IconScissors, IconSettings } from "@/components/icons";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false },
};

const highlights = [
  { icon: IconCalendar, text: "Confirm, reschedule and complete appointments in a day, week or month view." },
  { icon: IconScissors, text: "Manage services, prices, team schedules, breaks and days off." },
  { icon: IconGrid, text: "Update your gallery, reviews, opening hours and booking rules." },
  { icon: IconSettings, text: "Restyle colours, logo and copy — no code, no rebuild." },
];

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const session = await getAdminSession();
  if (session) redirect("/admin");
  const { redirect: redirectParam } = await searchParams;
  const redirectTo = safeAdminRedirect(redirectParam);

  // A <section> root rather than <div>: extensions that prepend <div> widgets to <body>
  // would otherwise be mistaken for this element by React's tag-based hydration.
  return (
    <section className="admin-shell grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-espresso text-cream lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -right-24 h-96 w-96 rounded-full opacity-25"
          style={{ background: "radial-gradient(circle, #c39a6b 0%, transparent 70%)" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 -left-24 h-[28rem] w-[28rem] rounded-full opacity-20"
          style={{ background: "radial-gradient(circle, #c39a6b 0%, transparent 70%)" }}
        />

        <Link href="/" className="relative flex items-center gap-2.5" aria-label="SalonFlow home">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cream text-espresso">
            <IconScissors className="h-5 w-5" />
          </span>
          <span className="font-serif text-2xl leading-none font-semibold tracking-tight">
            Salon<span className="text-caramel">Flow</span>
          </span>
        </Link>

        <div className="relative max-w-md">
          <p className="text-[0.68rem] font-bold tracking-[0.2em] text-caramel uppercase">Business dashboard</p>
          <h1 className="mt-4 font-serif text-[2.9rem] leading-[1.05] font-semibold tracking-tight">
            Your studio, running smoothly — every day.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-cream/70">
            One private workspace per business. Sign in to manage bookings, your team, services and your public website.
          </p>
          <ul className="mt-8 space-y-4">
            {highlights.map((item) => (
              <li key={item.text} className="flex items-start gap-3 text-sm leading-relaxed text-cream/85">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cream/10 text-caramel">
                  <item.icon className="h-4 w-4" />
                </span>
                <span className="pt-1">{item.text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-cream/50">© {new Date().getFullYear()} SalonFlow · Salon booking & business platform</p>
      </aside>

      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <Link href="/" className="inline-flex items-center gap-2.5 lg:hidden" aria-label="SalonFlow home">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-espresso text-cream">
              <IconScissors className="h-[18px] w-[18px]" />
            </span>
            <span className="font-serif text-[1.45rem] leading-none font-semibold tracking-tight text-ink">
              Salon<span className="text-caramel-deep">Flow</span>
            </span>
          </Link>

          <p className="mt-8 text-[0.68rem] font-bold tracking-[0.18em] text-caramel-deep uppercase lg:mt-0">
            Owner sign in
          </p>
          <h2 className="mt-2 font-serif text-[2.3rem] leading-tight font-semibold text-ink">Welcome back</h2>
          <p className="mt-2 text-sm leading-relaxed text-taupe">
            Sign in with the account for your business. Each account only sees its own bookings, team and settings.
          </p>

          <LoginForm redirectTo={redirectTo} />
        </div>
      </main>
    </section>
  );
}
