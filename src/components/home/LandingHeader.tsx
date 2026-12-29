"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The landing page header, fixed to the top so it stays in reach while scrolling. Over the hero it is
 * transparent; once the page scrolls it gets a dark, blurred background so the links stay readable.
 * It publishes its height as --landing-header-h so the hero can leave room for it.
 */
export default function LandingHeader({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => root.style.setProperty("--landing-header-h", `${el.offsetHeight}px`));
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--landing-header-h");
    };
  }, []);

  return (
    <header
      ref={ref}
      data-hero-header
      className={`fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-4 px-5 py-5 sm:py-6 text-white transition-[background-color,box-shadow] duration-300 sm:px-8 lg:px-12 xl:px-20 ${
        scrolled
          ? "bg-[#0b0620]/80 shadow-lg shadow-black/30 backdrop-blur-md"
          : "bg-transparent"
      }`}
    >
      {children}
    </header>
  );
}
