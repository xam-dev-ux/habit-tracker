import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Providers } from "./providers";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "Habit Tracker",
  description: "Daily check-in streaks, recorded onchain as a soulbound B20 Asset on Base.",
  other: {
    "base:app_id": "6a63c6238ce641820ba171a1",
    "talentapp:project_verification":
      "f912c026b8a95ac8b1072387886ed6f792d003293b005991e41b63ab31f99146af43e15620a06c2ea58bb679cbff7c609e7428ae0255a5f4e28d66e0ff2a5cbf",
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
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
