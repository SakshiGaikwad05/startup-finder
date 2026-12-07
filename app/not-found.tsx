import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <main id="main" className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <p className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-brand-600">Error 404</p>
      <h1 className="display-hero mt-3">Page not found</h1>
      <p className="mt-3 text-[15px] leading-7 text-gray-600">The page you&apos;re looking for doesn&apos;t exist or may have been moved.</p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Link href="/dashboard" className="btn-shine btn-premium inline-flex items-center justify-center rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700">
          Go to startups
        </Link>
        <Link href="/" className="inline-flex items-center justify-center rounded-xl border border-gray-200 bg-white px-5 py-3 text-sm font-semibold text-gray-800 transition-colors hover:border-gray-300">
          Back to home
        </Link>
      </div>
    </main>
  );
}
