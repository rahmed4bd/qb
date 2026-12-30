import { Copy, ExternalLink, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { bn, formatDate } from "@/lib/format";
import { listSets } from "@/lib/sets";

export const metadata: Metadata = { title: "প্রশ্ন-সেট" };

export default async function AdminSetsPage() {
  const sets = await listSets();
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-slate-600">বিল্ডারে বানানো কাস্টম সেট — শেয়ার-লিঙ্ক ও মক-পরীক্ষার জন্য।</p>
        <Link href="/admin/builder" className="btn btn-primary">
          <Pencil className="size-5" aria-hidden /> নতুন সেট
        </Link>
      </div>
      {sets.length === 0 ? (
        <p className="mt-6 text-slate-500">এখনো কোনো সেট নেই। “নতুন সেট” দিয়ে শুরু করুন।</p>
      ) : (
        <ul className="mt-4 divide-y divide-omr-line border-y border-omr-line">
          {sets.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{s.title}</p>
                <p className="text-sm text-slate-500">
                  {bn(s.size)}টি প্রশ্ন · {formatDate(s.createdAt)} · <code className="text-xs">/sets/{s.slug}</code>
                </p>
              </div>
              <Link href={`/sets/${s.slug}`} className="btn btn-ghost text-sm">
                <ExternalLink className="size-4" aria-hidden /> দেখুন
              </Link>
              <ShareCopy slug={s.slug} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ShareCopy({ slug }: { slug: string }) {
  return (
    <button
      type="button"
      className="btn btn-ghost text-sm"
      onClick={() => {
        void navigator.clipboard.writeText(`${window.location.origin}/sets/${slug}`);
      }}
    >
      <Copy className="size-4" aria-hidden /> লিঙ্ক কপি
    </button>
  );
}
