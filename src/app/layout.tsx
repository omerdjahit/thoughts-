import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import "./globals.css";
import { Splash } from "@/components/Splash";
import { startupImages } from "@/lib/splash-sizes";

// DM Sans everywhere (chosen by Omer, 8 Dec 2026): soft, friendly and clean.
const dmSans = DM_Sans({ variable: "--f-dmsans", subsets: ["latin"], weight: ["300", "400", "500", "600", "700", "800"] });

export const metadata: Metadata = {
  title: "thoughts? · Get lost in thought.",
  description: "A social discovery platform where ideas matter more than identities.",
  applicationName: "thoughts?",
  // Installed from the home screen: full screen, no browser bars, its own launch screen.
  appleWebApp: { capable: true, title: "thoughts?", statusBarStyle: "black-translucent", startupImage: startupImages },
  icons: {
    icon: [{ url: "/brand/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/brand/apple-touch-icon.png", sizes: "180x180" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#101019",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${dmSans.variable} h-full antialiased`}>
      <body className="h-full">
        <Splash />
        {children}
      </body>
    </html>
  );
}
