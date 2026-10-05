"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { Toaster } from "sonner";
import { THEME_COLOR, THEME_COOKIE, THEME_SCRIPT, type Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const CHANGED = "pilott:theme";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

function current(): Theme {
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

function stored(): Theme {
  return new RegExp(`(?:^|; )${THEME_COOKIE}=light`).test(document.cookie) ? "light" : "dark";
}

function apply(theme: Theme) {
  const root = document.documentElement;
  if (theme === "light") root.setAttribute("data-theme", "light");
  else root.removeAttribute("data-theme");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[theme]);
}

/**
 * Goes in <head>. In the server HTML it is a real script, so the saved theme is applied before the
 * first paint. When React renders it again in the browser it is plain text: scripts created there
 * never run, and React would warn about one.
 */
export function ThemeScript() {
  return <script type={typeof window === "undefined" ? "text/javascript" : "text/plain"} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />;
}

/** The theme that is on right now. The server always renders dark; the browser corrects it on hydration. */
export function useTheme(): Theme {
  return React.useSyncExternalStore(subscribe, current, () => "dark");
}

export function setTheme(theme: Theme) {
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
  const swap = () => {
    apply(theme);
    window.dispatchEvent(new Event(CHANGED));
  };
  // Cross-fade the whole page where the browser can; otherwise switch at once.
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!still && typeof document.startViewTransition === "function") document.startViewTransition(swap);
  else swap();
}

/** Sun / moon button that flips between the dark and the light look. */
export function ThemeToggle({ className, label }: { className?: string; label?: boolean }) {
  const theme = useTheme();
  const next = theme === "light" ? "dark" : "light";
  const text = next === "light" ? "Light mode" : "Dark mode";
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-full text-ink-muted transition-colors hover:bg-raised hover:text-ink",
        label ? "h-9 px-3 text-[13px] font-medium" : "size-9",
        className,
      )}
      aria-label={`Switch to ${text.toLowerCase()}`}
      title={`Switch to ${text.toLowerCase()}`}
    >
      {next === "light" ? <Sun className="size-4" /> : <Moon className="size-4" />}
      {label ? text : null}
    </button>
  );
}

/** Toasts in the colours of the current theme. Lives in the root layout, so it also keeps the theme applied. */
export function ThemedToaster() {
  const theme = useTheme();
  // In development React's Strict Mode remount resets <html> to the attributes in the JSX,
  // which drops the one the inline script set. Put it back before the browser paints.
  React.useLayoutEffect(() => {
    const drifted = stored() !== current();
    apply(stored());
    if (drifted) window.dispatchEvent(new Event(CHANGED));
  }, []);
  return (
    <Toaster position="top-right" theme={theme} richColors closeButton toastOptions={{ className: "font-sans !rounded-2xl !shadow-[var(--shadow-pop)] !text-[13px]" }} />
  );
}
