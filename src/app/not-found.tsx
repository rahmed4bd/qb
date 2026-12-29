import Link from "next/link";

export default function NotFound() {
  return (
    <div className="shell max-w-2xl pt-16">
      <h1 className="text-3xl">পাতাটি পাওয়া যায়নি</h1>
      <p className="mt-3 text-muted">এটি মুছে ফেলা হয়ে থাকতে পারে, অথবা ঠিকানাটি ভুল।</p>
      <Link href="/questions" className="btn btn-primary mt-6">
        প্রশ্নব্যাংকে যান
      </Link>
    </div>
  );
}
