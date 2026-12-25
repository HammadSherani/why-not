"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

// One soft ease and short, small moves throughout: content settles into place rather than flying in.
const EASE = "power2.out";

/**
 * Scroll animations for the landing page, driven by data attributes on the server-rendered markup:
 * - data-hero-header, data-hero-item, data-line, data-hero-stagger: the hero intro on load
 * - data-parallax: slow drift of the hero image while scrolling past it
 * - data-section: its direct children rise in when the section scrolls into view
 * - data-stagger (optional child selector): its children rise in one after another
 * - data-from="left" | "right": slides in a little from that side; data-zoom: settles in from slightly smaller
 * - data-count: the number counts up from 0, keeping its format ("5,000+", "95%")
 * Nothing moves for people who ask for reduced motion.
 */
export default function LandingAnimations({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const all = (selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector));
      const media = gsap.matchMedia();

      media.add("(prefers-reduced-motion: no-preference)", () => {
        // Hero intro, about 1.8s: the CSS fail-safe shows these elements at 2.5s regardless.
        // fromTo, not from: the CSS keeps these at opacity 0 until now, so "from" would end at 0.
        const shown = { autoAlpha: 1, x: 0, y: 0, yPercent: 0 };
        const intro = gsap.timeline({ defaults: { ease: EASE } });
        intro
          .fromTo(all("[data-hero-header]"), { y: -8, autoAlpha: 0 }, { ...shown, duration: 0.6 })
          .fromTo(all("[data-hero-item]").slice(0, 1), { y: 10, autoAlpha: 0 }, { ...shown, duration: 0.5 }, "-=0.3")
          .fromTo(
            all("[data-line]"),
            { yPercent: 100, autoAlpha: 0 },
            { ...shown, duration: 0.8, stagger: 0.1, ease: "power3.out" },
            "-=0.25"
          )
          .fromTo(all("[data-hero-item]").slice(1), { y: 12, autoAlpha: 0 }, { ...shown, duration: 0.6, stagger: 0.08 }, "-=0.5")
          .fromTo(all("[data-hero-stagger] > *"), { y: 12, autoAlpha: 0 }, { ...shown, duration: 0.5, stagger: 0.05 }, "-=0.45");

        for (const image of all("[data-parallax]")) {
          gsap.fromTo(
            image,
            { yPercent: 0, scale: 1.06 },
            {
              yPercent: 8,
              scale: 1.06,
              ease: "none",
              scrollTrigger: { trigger: image.parentElement, start: "top top", end: "bottom top", scrub: true },
            }
          );
        }

        for (const section of all("[data-section]")) {
          const kids = Array.from(section.children).filter(
            (child) => !child.matches("[data-stagger], [data-split]")
          );
          gsap.from(kids, {
            y: 20,
            autoAlpha: 0,
            duration: 0.8,
            stagger: 0.08,
            ease: EASE,
            clearProps: "transform,opacity,visibility",
            scrollTrigger: { trigger: section, start: "top 80%", once: true },
          });
        }

        for (const group of all("[data-stagger]")) {
          // A bare attribute renders as "true": then the direct children rise in. A selector (such as
          // ".swiper-slide") is looked up when the group scrolls in, as a carousel renders its slides late.
          const selector = group.dataset.stagger;
          const items = () =>
            Array.from(selector && selector !== "true" ? group.querySelectorAll(selector) : group.children);
          gsap.set(group, { autoAlpha: 0 });
          ScrollTrigger.create({
            trigger: group,
            start: "top 85%",
            once: true,
            onEnter: () => {
              gsap.set(group, { autoAlpha: 1 });
              const list = items();
              // Content that loads later (today's plans) may not be there yet: then it just shows.
              if (list.length === 0) return;
              gsap.from(list, {
                y: 24,
                autoAlpha: 0,
                duration: 0.75,
                stagger: 0.08,
                ease: EASE,
                clearProps: "transform,opacity,visibility",
              });
            },
          });
        }

        for (const element of all("[data-from]")) {
          gsap.from(Array.from(element.children), {
            x: element.dataset.from === "left" ? -24 : 24,
            autoAlpha: 0,
            duration: 0.8,
            stagger: 0.1,
            ease: EASE,
            clearProps: "transform,opacity,visibility",
            scrollTrigger: { trigger: element, start: "top 82%", once: true },
          });
        }

        for (const element of all("[data-zoom]")) {
          gsap.from(element, {
            scale: 0.96,
            autoAlpha: 0,
            duration: 1,
            ease: EASE,
            clearProps: "transform,opacity,visibility",
            scrollTrigger: { trigger: element, start: "top 85%", once: true },
          });
        }

        const restore: (() => void)[] = [];
        for (const element of all("[data-count]")) {
          // Update the existing text node so React's node stays in place.
          const node = element.firstChild;
          const original = element.textContent ?? "";
          const match = original.match(/^(\D*)([\d,]+)(.*)$/);
          if (!node || !match) continue;
          const [, prefix, digits, suffix] = match;
          const target = Number(digits.replace(/,/g, ""));
          const format = (value: number) =>
            prefix + (digits.includes(",") ? Math.round(value).toLocaleString("en-US") : String(Math.round(value))) + suffix;
          const counter = { value: 0 };
          node.nodeValue = format(0);
          gsap.to(counter, {
            value: target,
            duration: 1.8,
            ease: "power2.out",
            onUpdate: () => {
              node.nodeValue = format(counter.value);
            },
            scrollTrigger: { trigger: element, start: "top 88%", once: true },
          });
          restore.push(() => {
            node.nodeValue = original;
          });
        }
        return () => restore.forEach((undo) => undo());
      });

      // Images above the triggers change the layout once they load.
      const refresh = () => ScrollTrigger.refresh();
      window.addEventListener("load", refresh);
      return () => {
        window.removeEventListener("load", refresh);
        media.revert();
      };
    },
    { scope }
  );

  return (
    <div ref={scope} className="gsap-pending">
      {children}
    </div>
  );
}
