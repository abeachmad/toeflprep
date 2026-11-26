import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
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
  title: "TOEFLprep",
  description: "TOEFL iBT 2026 Reading and Listening preparation app",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <header className="print-hide sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
          <nav className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
            <Link href="/" className="text-sm font-bold tracking-wide text-slate-900">
              TOEFLprep
            </Link>
            <div className="flex items-center gap-2 text-sm">
              <Link href="/" className="rounded-md px-3 py-1.5 text-slate-700 hover:bg-slate-100">
                Home
              </Link>
              <Link href="/practice" className="rounded-md px-3 py-1.5 text-slate-700 hover:bg-slate-100">
                Practice
              </Link>
              <Link href="/simulation" className="rounded-md px-3 py-1.5 text-slate-700 hover:bg-slate-100">
                Simulation
              </Link>
            </div>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
