import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

const siteDescription =
  "Build an Injective character from stacked trait layers and download the PNG. Off-chain studio, v1.";

export const metadata: Metadata = {
  metadataBase: new URL("https://injenerate.vercel.app"),
  title: "INJENERATE",
  description: siteDescription,
  openGraph: {
    title: "INJENERATE",
    description: siteDescription,
    siteName: "INJENERATE",
    type: "website",
    images: [
      {
        url: "/og.jpg",
        width: 480,
        height: 480,
        alt: "INJENERATE character with a teal cap, skull face and purple superbased shirt on a yellow background",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "INJENERATE",
    description: siteDescription,
    images: ["/og.jpg"],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
