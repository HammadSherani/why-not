"use client";

/**
 * A script that runs while the browser parses the server HTML (before first paint).
 * React warns about executable scripts it renders in the browser, where they never run anyway,
 * so there it gets an inert type. See the Next.js guide "preventing flash before hydration".
 */
export default function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
