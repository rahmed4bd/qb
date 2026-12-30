import { InfinityLoader } from "@/components/logo";

/** রুট-লোডিং: প্রতিটি পেজ-নেভিগেশনে অসীম-লোডার দেখা যায় */
export default function Loading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center" role="status">
      <InfinityLoader className="size-14 text-omr" />
      <span className="sr-only">লোড হচ্ছে…</span>
    </div>
  );
}
