import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import { OfflineBanner } from "@/components/layout/offline-banner";
import { ThemedToaster, ThemeScript } from "@/components/ui/theme";
import { THEME_COLOR } from "@/lib/theme";
import "./globals.css";

// One friendly sans for the whole product; headings are simply heavier.
const sans = Onest({
  variable: "--font-sans-face",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Pilott", template: "%s · Pilott" },
  description: "The calm way to run an IEEE student branch: verified members, chapters, teams, events and a simple board.",
  applicationName: "Pilott",
  openGraph: {
    title: "Pilott",
    description: "The calm way to run an IEEE student branch.",
    siteName: "Pilott",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: THEME_COLOR.dark,
  colorScheme: "dark light",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // ThemeScript may add data-theme="light" before React hydrates, hence suppressHydrationWarning.
    <html lang="en" data-scroll-behavior="smooth" className={`${sans.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <ThemedToaster />
        <OfflineBanner />
      </body>
    </html>
  );
}
