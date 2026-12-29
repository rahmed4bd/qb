import { count } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SimpleForm } from "@/components/simple-form";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getUser, safeNext } from "@/lib/auth";

export const metadata: Metadata = { title: "অ্যাকাউন্ট খুলুন" };

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safeNext((await searchParams).next);
  if (await getUser()) redirect(next);
  const [{ total }] = await db.select({ total: count() }).from(users);
  return (
    <div className="shell max-w-md pt-12">
      <h1 className="mb-6 text-3xl">অ্যাকাউন্ট খুলুন</h1>
      {total === 0 && (
        <p className="mb-6 rounded-md bg-omr-tint px-4 py-3">
          এটি এই সাইটের প্রথম অ্যাকাউন্ট, তাই এটিই হবে <strong>অ্যাডমিন</strong>। সাইটের মালিক নিজে
          খুলুন।
        </p>
      )}
      <SimpleForm
        endpoint="/api/auth/signup"
        fields={[
          { name: "name", label: "নাম", autoComplete: "name" },
          { name: "email", label: "ইমেইল", type: "email", autoComplete: "email" },
          {
            name: "password",
            label: "পাসওয়ার্ড",
            type: "password",
            autoComplete: "new-password",
            hint: "অন্তত ৮ অক্ষর",
          },
        ]}
        submitLabel="অ্যাকাউন্ট খুলুন"
        redirectTo={total === 0 ? "/admin" : next}
      />
      <p className="mt-6">
        আগেই অ্যাকাউন্ট আছে?{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="link">
          লগইন করুন
        </Link>
      </p>
    </div>
  );
}
