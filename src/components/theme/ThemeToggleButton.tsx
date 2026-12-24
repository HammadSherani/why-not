"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";

/** Light / dark switch for headers without the signed-in controls (the landing page for visitors). */
export default function ThemeToggleButton({ onDark = false }: { onDark?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
      className={`flex size-9 shrink-0 items-center justify-center rounded-full transition-colors ${
        onDark
          ? "text-white/85 hover:bg-white/10 hover:text-white"
          : "text-black/70 hover:bg-black/[0.05] hover:text-black dark:text-white/80 dark:hover:bg-white/10 dark:hover:text-white"
      }`}
    >
      {isDark ? <Sun size={19} strokeWidth={1.8} /> : <Moon size={19} strokeWidth={1.8} />}
    </button>
  );
}
