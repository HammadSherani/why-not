import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/**
 * What a page may load and talk to. Scripts and styles need 'unsafe-inline' (Next.js and the theme
 * script are inline, and pages are cached, so no nonces); everything else is limited to what we use.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com",
  "font-src 'self' data:",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  // Photo uploads, Firebase push registration, and Iconify's icon API with its two fallbacks.
  `connect-src 'self' https://api.cloudinary.com https://*.googleapis.com https://api.iconify.design https://api.simplesvg.com https://api.unisvg.com${isDev ? " ws: wss:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The camera is for the verification selfie.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.1.6"],
  poweredByHeader: false,
  images: {
    // User photos are uploaded to Cloudinary.
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    // The legal pages used to be inside the profile; older notifications link there.
    return [
      { source: "/profile/legal", destination: "/legal/terms", permanent: false },
      { source: "/profile/privacy", destination: "/legal/privacy", permanent: false },
      // Placeholder "coming soon" pages that now have real pages.
      ...Object.entries({
        "help-center": "/help",
        "contact-support": "/contact?topic=support",
        "safety-center": "/safety",
        "community-guidelines": "/community-guidelines",
        "report-a-user": "/report-a-user",
        about: "/about",
        partners: "/partners",
        "contact-us": "/contact",
        faqs: "/faqs",
      }).map(([slug, destination]) => ({ source: `/coming-soon/${slug}`, destination, permanent: true })),
      { source: "/coming-soon/:slug*", destination: "/help", permanent: false },
    ];
  },
};

export default nextConfig;
