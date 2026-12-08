import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";

// Outfit: geometric and rounded, matching the "thoughts?" wordmark.
const brandFont = Outfit({
  variable: "--font-brand",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
});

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
    <html lang="en" className={`${brandFont.variable} h-full antialiased`}>
      <body className="h-full">{children}</body>
    </html>
  );
}
