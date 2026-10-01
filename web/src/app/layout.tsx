import type { Metadata, Viewport } from "next";
import { Geist_Mono, Manrope, Newsreader } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

// Newsreader sets the headings and the big numbers, Manrope keeps body text compact and crisp,
// Geist Mono carries labels, buttons and table heads.
const display = Newsreader({
  variable: "--font-display-face",
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  display: "swap",
});

const sans = Manrope({
  variable: "--font-sans-face",
  subsets: ["latin"],
  display: "swap",
});

const mono = Geist_Mono({
  variable: "--font-mono-face",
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
  themeColor: "#060d1b",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${display.variable} ${sans.variable} ${mono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster
          position="top-right"
          theme="dark"
          richColors
          closeButton
          toastOptions={{ className: "font-sans !rounded-[var(--radius-card)] !shadow-[var(--shadow-pop)] !text-[13px]" }}
        />
      </body>
    </html>
  );
}
