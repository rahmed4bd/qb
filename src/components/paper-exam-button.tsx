"use client";

import { Timer } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorText } from "@/lib/client";

export function PaperExamButton({
  paperId,
  label,
  signedIn,
}: {
  paperId: number;
  label: string;
  signedIn: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!signedIn) {
    return (
      <Link href={`/login?next=/banks/${paperId}`} className="btn btn-primary">
        <Timer className="size-5" aria-hidden />
        লগইন করে পরীক্ষা দিন
      </Link>
    );
  }
  return (
    <>
      <button
        type="button"
        disabled={busy}
        className="btn btn-primary"
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const { id } = await api<{ id: number }>(`/api/banks/${paperId}/exam`, "POST");
            router.push(`/exams/${id}`);
          } catch (e) {
            setError(errorText(e));
            setBusy(false);
          }
        }}
      >
        <Timer className="size-5" aria-hidden />
        {busy ? "প্রশ্নপত্র তৈরি হচ্ছে…" : label}
      </button>
      {error && (
        <p role="alert" className="w-full font-medium text-wrong">
          {error}
        </p>
      )}
    </>
  );
}
