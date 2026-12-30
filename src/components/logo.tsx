/**
 * qb-logo-v2 (Google Drive থেকে): অসীম (∞) চিহ্ন + মাঝ-বরাবর বিদ্যুৎ-রেখা,
 * ব্যাকগ্রাউন্ডে ব্র্যান্ড-রঙ (#ad1a5a — আগের লোগোর রঙই)।
 * SVG-র C2PA মেটাডেটা-ব্লব বাদ দেওয়া হয়েছে; রেখা-আর্ট হুবহু ফাইলের মতো।
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="-500 -500 1000 1000" className={className} aria-hidden>
      <rect x="-500" y="-500" width="1000" height="1000" rx="188" fill="var(--color-omr, #ad1a5a)" />
      <g fill="none" stroke="#fff" strokeWidth="56">
        <path d="M0 0C48 48 82 86 138 86C190 86 232 48 232 0S190 -86 138 -86H68" />
        <path d="M0 0C48 48 82 86 138 86C190 86 232 48 232 0S190 -86 138 -86H68" transform="rotate(180)" />
      </g>
      <g fill="#fff">
        <path d="M68 -214Q82 -156 110 -114H138V-58H130Q90 -50 68 -14Z" />
        <path d="M68 -214Q82 -156 110 -114H138V-58H130Q90 -50 68 -14Z" transform="rotate(180)" />
        <path d="M28 -320L-100 -200Q-64 -221 -28 -234V320L100 200Q64 221 28 234Z" />
      </g>
    </svg>
  );
}

/**
 * লোডিং-স্পিনার: শুধু অসীম-চিহ্ন, দুই-লব ধরে একটি আলো-ফড়া চিরন্তন ঘুরে চলে।
 * রঙ currentColor — যেখানে বসবে সেখানকার টেক্সট-রঙই নেবে (text-omr ইত্যাদি দিয়ে নিয়ন্ত্রণ)।
 * prefers-reduced-motion হলে অ্যানিমেশন বন্ধ — অসীম-চিহ্ন স্থির দেখায়।
 */
export function InfinityLoader({ className }: { className?: string }) {
  return (
    <svg
      viewBox="-280 -280 560 560"
      className={className ? `qb-inf ${className}` : "qb-inf"}
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="56"
      strokeLinecap="round"
    >
      <path
        d="M0 0C48 48 82 86 138 86C190 86 232 48 232 0S190 -86 138 -86H68"
        pathLength={100}
      />
      <path
        d="M0 0C48 48 82 86 138 86C190 86 232 48 232 0S190 -86 138 -86H68"
        transform="rotate(180)"
        pathLength={100}
      />
    </svg>
  );
}
