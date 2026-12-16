import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Compass, Info, Sparkles } from "lucide-react";
import { comingSoonPages, type ComingSoonSlug } from "@/lib/coming-soon";

// Only the pages listed in comingSoonPages exist; any other slug is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(comingSoonPages).map((slug) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

function pageFor(slug: string) {
  return Object.hasOwn(comingSoonPages, slug) ? comingSoonPages[slug as ComingSoonSlug] : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = pageFor((await params).slug);
  return page ? { title: `${page.title} - Coming soon | WhyNot`, description: page.description } : {};
}

export default async function ComingSoonPage({ params }: Props) {
  const page = pageFor((await params).slug);
  if (!page) notFound();
  const { hint } = page;

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-black px-5 py-16 text-white">
      {/* Soft brand glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 size-[36rem] -translate-x-1/2 rounded-full bg-[#ff5870]/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 right-[-10rem] size-[28rem] rounded-full bg-[#ff7651]/10 blur-3xl"
      />

      <div className="animate-fade-up relative w-full max-w-lg text-center">
        <Link href="/" aria-label="WhyNot home" className="inline-block">
          <Image src="/assets/logo.png" alt="WhyNot" width={90} height={58} className="mx-auto h-auto w-16" />
        </Link>

        <span className="mt-8 inline-flex items-center gap-1.5 rounded-full border border-[#ff5870]/40 bg-[#ff5870]/10 px-3 py-1 text-xs font-medium text-[#ff8a92]">
          <Sparkles size={12} />
          Coming soon
        </span>

        <h1 className="mt-4 text-3xl font-bold sm:text-4xl">{page.title}</h1>
        <p className="mx-auto mt-3 max-w-md text-sm text-white/65">{page.description}</p>

        {hint && (
          <p className="mx-auto mt-6 flex max-w-md items-start gap-2 rounded-xl border border-white/10 bg-white/5 p-4 text-left text-xs text-white/75">
            <Info size={14} className="mt-0.5 shrink-0 text-[#ff8a92]" />
            {hint}
          </p>
        )}

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/"
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-white/20 px-5 text-sm font-medium text-white transition-colors hover:bg-white/10"
          >
            <ArrowLeft size={16} />
            Back to home
          </Link>
          <Link
            href="/discover"
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            <Compass size={16} />
            Explore plans
          </Link>
        </div>
      </div>
    </main>
  );
}
