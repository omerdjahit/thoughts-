import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

// Plus Jakarta Sans for the interface: clean, modern and soft.
const brandFont = Plus_Jakarta_Sans({
  variable: "--font-brand",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
});

// Fraunces for the thoughts themselves: a warm, literary serif that makes ideas read like ideas.
const serifFont = Fraunces({
  variable: "--font-thought",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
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
    <html lang="en" className={`${brandFont.variable} ${serifFont.variable} h-full antialiased`}>
      <body className="h-full">{children}</body>
    </html>
  );
}
