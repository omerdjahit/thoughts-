import type { Metadata, Viewport } from "next";
import { DM_Sans, Fraunces, Instrument_Sans, Instrument_Serif, Inter, Manrope, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

// Default pair: Plus Jakarta Sans for the interface, Fraunces for the thoughts themselves.
const jakarta = Plus_Jakarta_Sans({ variable: "--f-jakarta", subsets: ["latin"], weight: ["300", "400", "500", "600", "700", "800"] });
const fraunces = Fraunces({ variable: "--f-fraunces", subsets: ["latin"], weight: ["300", "400", "500", "600"] });

// TEMPORARY font preview options (see src/lib/font-choice.ts). Not preloaded, so they only
// download if picked. Remove the unused ones once Omer has chosen.
const manrope = Manrope({ variable: "--f-manrope", subsets: ["latin"], weight: ["400", "500", "600", "700"], preload: false });
const iSans = Instrument_Sans({ variable: "--f-isans", subsets: ["latin"], weight: ["400", "500", "600", "700"], preload: false });
const iSerif = Instrument_Serif({ variable: "--f-iserif", subsets: ["latin"], weight: ["400"], preload: false });
const inter = Inter({ variable: "--f-inter", subsets: ["latin"], weight: ["400", "500", "600", "700"], preload: false });
const newsreader = Newsreader({ variable: "--f-newsreader", subsets: ["latin"], weight: ["400", "500", "600"], preload: false });
const dmSans = DM_Sans({ variable: "--f-dmsans", subsets: ["latin"], weight: ["400", "500", "600", "700"], preload: false });

const fontVars = [jakarta, fraunces, manrope, iSans, iSerif, inter, newsreader, dmSans].map((f) => f.variable).join(" ");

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
    <html lang="en" data-theme="neon" suppressHydrationWarning className={`${fontVars} h-full antialiased`}>
      <body className="h-full">{children}</body>
    </html>
  );
}
