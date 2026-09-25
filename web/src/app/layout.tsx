import type { Metadata, Viewport } from "next";
import { Manrope, Space_Grotesk } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

// Space Grotesk carries the headings and numbers; Manrope keeps body text compact and crisp.
const display = Space_Grotesk({
  variable: "--font-display-face",
  subsets: ["latin"],
  display: "swap",
});

const sans = Manrope({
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
  themeColor: "#1a5cf5",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${display.variable} ${sans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster
          position="top-right"
          richColors
          closeButton
          toastOptions={{ className: "font-sans !rounded-xl !shadow-[var(--shadow-pop)] !text-[13px]" }}
        />
      </body>
    </html>
  );
}
