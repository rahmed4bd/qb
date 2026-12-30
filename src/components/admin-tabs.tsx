"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { bn } from "@/lib/format";

const TABS = [
  ["/admin", "প্রশ্ন"],
  ["/admin/review", "যাচাই"],
  ["/admin/banks", "প্রশ্নপত্র"],
  ["/admin/sets", "সেট বিল্ডার"],
  ["/admin/terms", "ক্যাটাগরি"],
  ["/admin/import", "ইমপোর্ট"],
  ["/admin/verify", "AI যাচাই"],
  ["/admin/users", "সদস্য"],
] as const;

export function AdminTabs({ pending, mismatches }: { pending: number; mismatches?: number }) {
  const path = usePathname();
  return (
    <nav
      aria-label="অ্যাডমিন মেনু"
      className="mt-4 flex gap-1 overflow-x-auto border-b border-omr-line"
    >
      {TABS.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={
            path === href || (href !== "/admin" && path.startsWith(`${href}/`)) ? "page" : undefined
          }
          className="flex min-h-12 flex-none items-center border-b-[3px] border-transparent px-2 sm:px-3 font-medium hover:text-omr aria-[current=page]:border-omr aria-[current=page]:font-semibold aria-[current=page]:text-omr"
        >
          {label}
          {href === "/admin/review" && pending > 0 && (
            <span className="ml-1.5 rounded-full bg-omr px-2 text-xs font-semibold text-white">
              {bn(pending)}
              <span className="sr-only">টি অপেক্ষায়</span>
            </span>
          )}
          {href === "/admin/verify" && mismatches != null && mismatches > 0 && (
            <span className="ml-1.5 rounded-full bg-red-600 px-2 text-xs font-semibold text-white">
              {bn(mismatches)}
              <span className="sr-only">টি অমিল-নোটিফিকেশন</span>
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
