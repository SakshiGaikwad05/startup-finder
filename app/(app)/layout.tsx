import { NavBar } from "@/components/NavBar";
import { Footer } from "@/components/Footer";

/** The authenticated app shell. Marketing pages live in the (marketing) route group instead. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <NavBar />
      <main id="main" className="mx-auto max-w-6xl px-4 py-5 pb-10 sm:py-8 sm:pb-12">
        {children}
      </main>
      <Footer />
    </>
  );
}
