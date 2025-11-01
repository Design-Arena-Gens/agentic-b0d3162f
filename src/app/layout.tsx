import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TriConnectAI | Real-Time Multi-Modal Translation",
  description:
    "TriConnectAI connects sign language, speech, and text conversations with realtime AI-assisted translation.",
  metadataBase: new URL("https://agentic-b0d3162f.vercel.app"),
  openGraph: {
    title: "TriConnectAI",
    description:
      "Bridge communication gaps with realtime sign, speech, and text translation.",
    url: "https://agentic-b0d3162f.vercel.app",
    siteName: "TriConnectAI",
  },
  twitter: {
    card: "summary_large_image",
    title: "TriConnectAI",
    description:
      "Real-time multi-modal translation hub for sign, speech, and text.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-slate-950`}
      >
        {children}
      </body>
    </html>
  );
}
