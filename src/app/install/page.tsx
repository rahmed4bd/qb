import type { Metadata } from "next";
import { InstallButton } from "@/components/install";

export const metadata: Metadata = { title: "মোবাইলে অ্যাপ বসান" };

const ANDROID = [
  "অ্যান্ড্রয়েড ফোনে Chrome দিয়ে এই সাইটটি খুলুন।",
  "ওপরের ডান কোণে তিন ডটের মেনু চাপুন।",
  "‘Add to Home screen’ বা ‘Install app’ বেছে নিন।",
  "হোম স্ক্রিনে qb আইকন আসবে। সেটি চাপলে অ্যাপের মতো খুলবে।",
];

export default function InstallPage() {
  return (
    <div className="shell max-w-2xl pt-8">
      <h1 className="text-3xl">মোবাইলে অ্যাপ হিসেবে বসান</h1>
      <p className="mt-3 text-lg text-muted">
        প্লে স্টোর লাগবে না, খরচও নেই। ওয়েবসাইট আর অ্যাপে একই অ্যাকাউন্ট ও একই তথ্য থাকে।
      </p>
      <InstallButton />
      <ol className="mt-8 divide-y divide-omr-line border-y border-omr-line">
        {ANDROID.map((step, i) => (
          <li key={step} className="flex gap-4 py-4">
            <span className="bubble" data-state="filled" aria-hidden>
              {["১", "২", "৩", "৪"][i]}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-muted">
        আইফোনে Safari দিয়ে খুলে Share বোতাম থেকে ‘Add to Home Screen’ বেছে নিন। অ্যাপ চালাতে ইন্টারনেট
        লাগবে।
      </p>
    </div>
  );
}
