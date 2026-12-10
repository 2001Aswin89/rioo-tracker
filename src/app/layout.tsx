import type { Metadata, Viewport } from "next";
import { GoogleAnalytics } from "@next/third-parties/google";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "RIOO Tracker", template: "%s · RIOO Tracker" },
  description: "Monthly content tracker, dashboard and client view for a retainer.",
  robots: { index: false, follow: false }, // an internal tool: keep it out of search engines
};

export const viewport: Viewport = { themeColor: "#f6f6f3" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  const gaId = process.env.NEXT_PUBLIC_GA_ID;
  return (
    <html lang="en">
      <body className="min-h-svh">
        {children}
        {gaId ? <GoogleAnalytics gaId={gaId} /> : null}
      </body>
    </html>
  );
}
