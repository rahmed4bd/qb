/** ‘q’ ও ‘b’, OMR শিটের একটি ফাঁকা আর একটি ভরাট বৃত্ত দিয়ে */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="6" fill="#ad1a5a" />
      <g fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round">
        <circle cx="9.8" cy="16" r="4.4" />
        <path d="M14.2 11.8V24.4M17.8 7.6V20.2" />
      </g>
      <circle cx="22.2" cy="16" r="5.6" fill="#fff" />
    </svg>
  );
}
