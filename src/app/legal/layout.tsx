import Image from "next/image";
import Link from "next/link";

/** Public: people read these before they sign up. */
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  const link = "text-black/70 hover:text-black dark:text-white/75 dark:hover:text-white";
  return (
    <div className="min-h-screen bg-white text-black dark:bg-black dark:text-white">
      <header className="flex items-center justify-between gap-4 px-6 py-6 sm:px-10 sm:py-8 lg:px-16 xl:px-24">
        <Link href="/" aria-label="WhyNot home" className="shrink-0">
          <Image src="/assets/logo.png" alt="WhyNot" width={90} height={58} className="hidden h-auto w-16 dark:block" />
          <Image src="/assets/logo-black.png" alt="WhyNot" width={90} height={58} className="block h-auto w-16 dark:hidden" />
        </Link>
        <nav aria-label="Legal" className="flex items-center gap-5 text-sm">
          <Link href="/legal/terms" className={link}>
            Terms
          </Link>
          <Link href="/legal/privacy" className={link}>
            Privacy
          </Link>
          <Link href="/" className={link}>
            Home
          </Link>
        </nav>
      </header>
      <main>{children}</main>
    </div>
  );
}
