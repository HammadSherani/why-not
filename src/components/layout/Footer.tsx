import Image from "next/image";
import Link from "next/link";
import { comingSoonHref } from "@/lib/coming-soon";

// Landing-page sections use "/#id" so the links also work from other pages.
// Activity links open Discover with that category already filtered.
const discoverCategory = (...categories: string[]) => `/discover?category=${categories.join(",")}`;

const footerColumns = [
  {
    title: "Discover",
    links: [
      { label: "Discover Plans", href: "/discover" },
      { label: "Create a Plan", href: "/plan/create-my-plan" },
      { label: "How It Works", href: "/#how-it-works" },
      { label: "Explore Activities", href: "/#activities" },
      { label: "Today's Plans", href: "/#featured" },
      { label: "Community Stories", href: "/#community" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Help Center", href: comingSoonHref("help-center") },
      { label: "Contact Support", href: comingSoonHref("contact-support") },
      { label: "Safety Center", href: comingSoonHref("safety-center") },
      { label: "Community Guidelines", href: comingSoonHref("community-guidelines") },
      { label: "Report a User", href: comingSoonHref("report-a-user") },
      { label: "Manage Account", href: "/profile" },
    ],
  },
  {
    title: "Activities",
    links: [
      { label: "Dinner Meetups", href: discoverCategory("Dinner") },
      { label: "Coffee Plans", href: discoverCategory("Coffee") },
      { label: "Hiking", href: discoverCategory("Hiking") },
      { label: "Sports", href: discoverCategory("Sports") },
      { label: "Travel", href: discoverCategory("Travel") },
      { label: "Live Events", href: discoverCategory("Music", "Nightlife") },
    ],
  },
  {
    title: "About",
    links: [
      { label: "About WhyNot", href: comingSoonHref("about") },
      { label: "Our Community", href: "/#community" },
      { label: "Careers", href: comingSoonHref("careers") },
      { label: "Partners", href: comingSoonHref("partners") },
      { label: "Contact Us", href: comingSoonHref("contact-us") },
      { label: "FAQs", href: comingSoonHref("faqs") },
    ],
  },
];

const bottomLinks = [
  { label: "Privacy Policy", href: "/legal/privacy" },
  { label: "Terms of Service", href: "/legal/terms" },
  // The privacy policy has the cookies section.
  { label: "Cookie Policy", href: "/legal/privacy" },
  { label: "Support", href: comingSoonHref("help-center") },
];

/** Member pages the admin can't use, swapped for the matching admin page. */
function forAdmin(link: { label: string; href: string }) {
  if (link.href === "/discover") return { label: "Admin panel", href: "/admin" };
  if (link.href === "/plan/create-my-plan") return { label: "Review plans", href: "/admin/plans" };
  if (link.href === "/profile") return { label: "Manage users", href: "/admin/users" };
  if (link.href.startsWith("/discover")) return { ...link, href: "/admin/plans" };
  return link;
}

export default function Footer({ admin = false }: { admin?: boolean }) {
  const columns = admin
    ? footerColumns.map((column) => ({ ...column, links: column.links.map(forAdmin) }))
    : footerColumns;
  return (
    <footer id="contact" className="scroll-mt-4 bg-black px-5 py-14 text-white sm:px-8 sm:py-16 lg:px-12 xl:px-20">
      <div className="mx-auto max-w-6xl text-center">
        <Link href="/" aria-label="WhyNot home" className="mx-auto inline-block">
          <Image src="/assets/logo.png" alt="WhyNot" width={90} height={58} className="h-auto w-16" />
        </Link>

        <h2 className="mt-6 text-2xl font-bold sm:text-3xl">Turn Plans Into Real Experiences</h2>

        <p className="mx-auto mt-3 max-w-xl text-sm text-white/60">
          Join a community where shared interests become real meetups, meaningful connections, and unforgettable
          memories.
        </p>

        <div className="mt-12 grid grid-cols-2 gap-x-6 gap-y-10 text-left sm:grid-cols-4">
          {columns.map(({ title, links }) => (
            <div key={title}>
              <h3 className="text-sm font-semibold text-white">{title}</h3>
              <ul className="mt-4 space-y-3">
                {links.map(({ label, href }) => (
                  <li key={label}>
                    <Link href={href} className="text-sm text-white/60 hover:text-white">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 border-t border-[#ff5870]/40" />

        <div className="mt-6 flex flex-col items-center justify-between gap-4 sm:flex-row">
          <p className="text-xs text-white/60">&copy; {new Date().getFullYear()} WhyNot. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-5">
            {bottomLinks.map(({ label, href }) => (
              <Link key={label} href={href} className="text-xs text-white/60 hover:text-white">
                {label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
