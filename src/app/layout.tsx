import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import "./globals.css";

// DM Sans everywhere (chosen by Omer, 8 Dec 2026): soft, friendly and clean.
const dmSans = DM_Sans({ variable: "--f-dmsans", subsets: ["latin"], weight: ["300", "400", "500", "600", "700", "800"] });

export const metadata: Metadata = {
  title: "thoughts? · Get lost in thought.",
  description: "A social discovery platform where ideas matter more than identities.",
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
      <body className="h-full">{children}</body>
    </html>
  );
}
