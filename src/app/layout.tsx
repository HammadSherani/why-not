import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import InlineScript from "@/components/theme/InlineScript";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import AppToaster from "@/components/theme/AppToaster";
import "./globals.css";

const themeInitScript = `
  try {
    var theme = localStorage.getItem("theme");
    if (theme !== "light") document.documentElement.classList.add("dark");
  } catch (e) {}
`;

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// The on-screen keyboard shrinks the layout (100dvh), so the chat box stays above it.
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export const metadata: Metadata = {
  title: { default: "WhyNot? — Plan less. Live more.", template: "%s · WhyNot?" },
  description: "Find last minute plans, spontaneous events, and exciting people around you.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} h-full scroll-smooth antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <InlineScript html={themeInitScript} />
        <ThemeProvider>
          {children}
          <AppToaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
