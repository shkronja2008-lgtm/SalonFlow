import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-linen px-6 py-16">
      <div className="max-w-md text-center">
        <p className="text-[0.7rem] font-bold tracking-[0.24em] text-caramel-deep uppercase">Page not found</p>
        <h1 className="mt-4 font-serif text-5xl font-semibold text-ink">This page took the day off.</h1>
        <p className="mt-4 text-sm leading-relaxed text-taupe">
          The page you are looking for does not exist, or the business link has changed.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="admin-btn admin-btn-primary">
            Back to SalonFlow
          </Link>
          <Link href="/admin/login" className="admin-btn admin-btn-secondary">
            Admin sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
