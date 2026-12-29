import { count } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SimpleForm } from "@/components/simple-form";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getUser, safeNext } from "@/lib/auth";

export const metadata: Metadata = { title: "লগইন" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safeNext((await searchParams).next);
  if (await getUser()) redirect(next);
  // কোনো অ্যাকাউন্টই না থাকলে লগইন করার কিছু নেই; মালিক সরাসরি প্রথম অ্যাকাউন্ট খুলবেন
  const [{ total }] = await db.select({ total: count() }).from(users);
  if (total === 0) redirect(`/signup?next=${encodeURIComponent(next)}`);
  return (
    <div className="shell max-w-md pt-12">
      <h1 className="mb-6 text-3xl">লগইন</h1>
      <SimpleForm
        endpoint="/api/auth/login"
        fields={[
          { name: "email", label: "ইমেইল", type: "email", autoComplete: "email" },
          {
            name: "password",
            label: "পাসওয়ার্ড",
            type: "password",
            autoComplete: "current-password",
          },
        ]}
        submitLabel="লগইন করুন"
        redirectTo={next}
      />
      <p className="mt-6">
        অ্যাকাউন্ট নেই?{" "}
        <Link href={`/signup?next=${encodeURIComponent(next)}`} className="link">
          নতুন অ্যাকাউন্ট খুলুন
        </Link>
      </p>
      <p className="mt-2 text-sm text-muted">
        পাসওয়ার্ড ভুলে গেলে অ্যাডমিনকে জানান, তিনি নতুন পাসওয়ার্ড দিতে পারবেন।
      </p>
    </div>
  );
}
