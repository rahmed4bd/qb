"use client";

import { Bookmark, BookOpen, House, LibraryBig, SquarePen, Timer, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "হোম", icon: House },
  { href: "/banks", label: "প্রশ্নব্যাংক", icon: LibraryBig },
  { href: "/exams", label: "পরীক্ষা", icon: Timer },
  { href: "/notes", label: "পড়ুন", icon: BookOpen },
  { href: "/saved", label: "সংরক্ষিত", icon: Bookmark },
  { href: "/my", label: "আমার", icon: UserRound },
];

const ADMIN = { href: "/admin", label: "অ্যাডমিন", icon: SquarePen };

const under = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

const isActive = (path: string, href: string) => {
  if (href === "/") return path === "/";
  // ‘প্রশ্নব্যাংক’-এর দুটি ট্যাব: প্রশ্নপত্র ও সব প্রশ্ন
  return under(path, href) || (href === "/banks" && under(path, "/questions"));
};

export function TopNav({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  const items = [...ITEMS.slice(1), ...(isAdmin ? [ADMIN] : [])];
  return (
    <nav aria-label="প্রধান মেনু" className="hidden h-full md:flex">
      {items.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(path, href) ? "page" : undefined}
          className="flex items-center border-b-[3px] border-transparent px-3 pt-[3px] font-medium hover:text-omr aria-[current=page]:border-omr aria-[current=page]:font-semibold aria-[current=page]:text-omr"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** ছোট পর্দায় ছয়টি আইটেম; অ্যাডমিনের ‘সংরক্ষিত’ থাকে ‘আমার’ পাতায় */
export function BottomNav({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  const items = ITEMS.map((item) => (isAdmin && item.href === "/saved" ? ADMIN : item));
  if (/^\/exams\/\d+/.test(path)) return null;
  return (
    <nav
      aria-label="নিচের মেনু"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-omr-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {items.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(path, href) ? "page" : undefined}
          className="flex h-16 flex-col items-center justify-center gap-0.5 text-xs text-muted aria-[current=page]:font-semibold aria-[current=page]:text-omr"
        >
          <Icon className="size-[1.375rem]" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
