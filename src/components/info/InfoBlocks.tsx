import Link from "next/link";
import type { LucideIcon } from "lucide-react";

/** Page title and intro for the help, safety and company pages. */
export function InfoHeader({ eyebrow, title, intro }: { eyebrow?: string; title: string; intro: string }) {
  return (
    <div className="max-w-3xl">
      {eyebrow && <p className="text-xs font-semibold uppercase tracking-wider text-[#ff5870]">{eyebrow}</p>}
      <h1 className="mt-1 text-3xl font-semibold sm:text-4xl">{title}</h1>
      <p className="mt-3 text-sm leading-6 text-black/60 dark:text-white/60 sm:text-base">{intro}</p>
    </div>
  );
}

export function InfoSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="max-w-3xl">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-2 space-y-3 text-sm leading-6 text-black/65 dark:text-white/65">{children}</div>
    </section>
  );
}

/** A grid of icon cards; each can link somewhere. */
export function InfoCards({
  items,
}: {
  items: { icon: LucideIcon; title: string; body: string; href?: string; cta?: string }[];
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(({ icon: Icon, title, body, href, cta }) => {
        const content = (
          <>
            <span className="flex size-10 items-center justify-center rounded-xl bg-[#ff5870]/10 text-[#ff5870]">
              <Icon size={20} />
            </span>
            <h3 className="mt-4 text-base font-semibold">{title}</h3>
            <p className="mt-1.5 text-sm leading-6 text-black/60 dark:text-white/60">{body}</p>
            {href && cta && <span className="mt-3 inline-block text-sm font-semibold text-[#ff5870]">{cta} →</span>}
          </>
        );
        const box =
          "block h-full rounded-2xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/10 dark:bg-white/[0.03]";
        return href ? (
          <Link key={title} href={href} className={`${box} transition-colors hover:border-[#ff5870]/50`}>
            {content}
          </Link>
        ) : (
          <div key={title} className={box}>
            {content}
          </div>
        );
      })}
    </div>
  );
}

/** Collapsible questions and answers (native <details>, works without JavaScript). */
export function InfoFaq({ items }: { items: { q: string; a: React.ReactNode }[] }) {
  return (
    <div className="max-w-3xl divide-y divide-black/10 rounded-2xl border border-black/10 dark:divide-white/10 dark:border-white/10">
      {items.map(({ q, a }) => (
        <details key={q} className="group px-5 py-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            {q}
            <span aria-hidden="true" className="text-lg leading-none text-[#ff5870] transition-transform group-open:rotate-45">
              +
            </span>
          </summary>
          <div className="mt-2 text-sm leading-6 text-black/65 dark:text-white/65">{a}</div>
        </details>
      ))}
    </div>
  );
}

/** "Still need help?" box at the end of a page. */
export function InfoContactCta({ topic, text = "Still need help? Our team reads every message." }: { topic?: string; text?: string }) {
  return (
    <div className="flex max-w-3xl flex-col items-start justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#ff5870]/15 to-[#ff7651]/10 p-6 sm:flex-row sm:items-center">
      <p className="text-sm font-medium">{text}</p>
      <Link
        href={topic ? `/contact?topic=${topic}` : "/contact"}
        className="inline-flex h-11 shrink-0 items-center rounded-lg bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-5 text-sm font-semibold text-white hover:opacity-90"
      >
        Contact us
      </Link>
    </div>
  );
}

export const infoLink = "font-medium text-[#ff5870] hover:underline";
