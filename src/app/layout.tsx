import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/anek-bangla/wght.css";
import { RouteProgress } from "@/components/route-progress";
import "@fontsource-variable/noto-serif-bengali/wght.css";
import "./globals.css";
import { Plus } from "lucide-react";
import Link from "next/link";
import { BottomNav, TopNav } from "@/components/nav";
import { RegisterServiceWorker } from "@/components/install";
import { Logo } from "@/components/logo";
import { getUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: { default: "qb | বাংলা প্রশ্নব্যাংক", template: "%s | qb" },
  description:
    "চাকরি, ভর্তি ও বোর্ড পরীক্ষার বাংলা প্রশ্নব্যাংক। ব্যাখ্যাসহ প্রশ্ন অনুশীলন করুন, সময় ধরে পরীক্ষা দিন।",
  applicationName: "qb",
  appleWebApp: { capable: true, title: "qb" },
  icons: {
    icon: ["/favicon.ico", "/icons/icon-192.png"],
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#ad1a5a",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await getUser();
  return (
    <html lang="bn">
      <body className="flex min-h-dvh flex-col antialiased">
        <RouteProgress />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:p-3"
        >
          মূল অংশে যান
        </a>
        <header className="border-b border-omr-line bg-white">
          <div className="shell flex h-16 items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5 text-2xl font-bold">
              <Logo className="size-9" />
              qb
            </Link>
            <TopNav isAdmin={user?.role === "admin"} />
            <div className="ml-auto flex items-center gap-2">
              {user ? (
                <Link href="/questions/new" className="btn btn-line btn-sm">
                  <Plus className="size-4" aria-hidden />
                  প্রশ্ন যুক্ত করুন
                </Link>
              ) : (
                <>
                  <Link href="/login" className="btn btn-sm max-sm:hidden">
                    লগইন
                  </Link>
                  <Link href="/signup" className="btn btn-primary btn-sm">
                    অ্যাকাউন্ট খুলুন
                  </Link>
                </>
              )}
            </div>
          </div>
        </header>
        <main id="main" className="flex-1 pb-16">
          {children}
        </main>
        <footer className="border-t border-omr-line pb-24 pt-6 text-sm text-muted md:pb-6">
          <div className="shell flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <p>qb, বাংলা প্রশ্নব্যাংক</p>
            <Link href="/install" className="link">
              মোবাইলে অ্যাপ হিসেবে বসান
            </Link>
          </div>
        </footer>
        <BottomNav isAdmin={user?.role === "admin"} />
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
