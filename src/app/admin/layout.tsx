import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminTabs } from "@/components/admin-tabs";
import { pageAdmin } from "@/lib/auth";
import { countPending } from "@/lib/questions";
import { countUnreadMismatch } from "@/lib/verify-runner";

export const metadata: Metadata = { title: "অ্যাডমিন" };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await pageAdmin("/admin");
  const [pending, mismatches] = await Promise.all([countPending(), countUnreadMismatch()]);
  return (
    <div className="shell pt-8">
      <h1 className="text-3xl">অ্যাডমিন প্যানেল</h1>
      <AdminTabs pending={pending} mismatches={mismatches} />
      <div className="pt-8">{children}</div>
    </div>
  );
}
