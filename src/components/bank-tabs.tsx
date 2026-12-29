import Link from "next/link";

const TABS = [
  ["/banks", "সাল অনুযায়ী প্রশ্নপত্র"],
  ["/questions", "ক্যাটাগরি অনুযায়ী সব প্রশ্ন"],
] as const;

export function BankTabs({ current }: { current: (typeof TABS)[number][0] }) {
  return (
    <nav aria-label="প্রশ্ন দেখার ধরন" className="mb-6 flex gap-1 overflow-x-auto border-b border-omr-line">
      {TABS.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={current === href ? "page" : undefined}
          className="flex min-h-11 flex-none items-center border-b-[3px] border-transparent px-2 text-sm font-medium hover:text-omr aria-[current=page]:border-omr aria-[current=page]:font-semibold aria-[current=page]:text-omr sm:px-3 sm:text-base"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
