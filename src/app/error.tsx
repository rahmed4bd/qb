"use client";

export default function ErrorPage() {
  return (
    <div className="shell max-w-2xl pt-16">
      <h1 className="text-3xl">পাতাটি খোলা গেল না</h1>
      <p className="mt-3 text-muted">সার্ভার বা ইন্টারনেটে সমস্যা হতে পারে। একটু পরে আবার চেষ্টা করুন।</p>
      <button type="button" className="btn btn-primary mt-6" onClick={() => location.reload()}>
        আবার চেষ্টা করুন
      </button>
    </div>
  );
}
