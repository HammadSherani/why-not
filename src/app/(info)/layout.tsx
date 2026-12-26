import Image from "next/image";
import Link from "next/link";
import Footer from "@/components/layout/Footer";

const nav = [
  { label: "Help", href: "/help" },
  { label: "Safety", href: "/safety" },
  { label: "Contact", href: "/contact" },
  { label: "Home", href: "/" },
];

/** Public help, safety and company pages (linked from the footer). */
export default function InfoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-white text-black dark:bg-black dark:text-white">
      <header className="flex items-center justify-between gap-4 px-6 py-6 sm:px-10 sm:py-8 lg:px-16 xl:px-24">
        <Link href="/" aria-label="WhyNot home" className="shrink-0">
          <Image src="/assets/logo.png" alt="WhyNot" width={90} height={58} className="hidden h-auto w-16 dark:block" />
          <Image src="/assets/logo-black.png" alt="WhyNot" width={90} height={58} className="block h-auto w-16 dark:hidden" />
        </Link>
        <nav aria-label="Help and info" className="flex items-center gap-4 text-sm sm:gap-5">
          {nav.map(({ label, href }) => (
            <Link key={href} href={href} className="text-black/70 hover:text-black dark:text-white/75 dark:hover:text-white">
              {label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="flex-1 px-6 pb-16 sm:px-10 lg:px-16 xl:px-24">{children}</main>
      <Footer />
    </div>
  );
}
