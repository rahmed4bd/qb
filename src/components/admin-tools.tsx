"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, errorText } from "@/lib/client";

/** জমা পড়া প্রশ্ন প্রকাশ বা ফেরত */
export function ReviewButtons({ id, status }: { id: number; status: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function review(action: "publish" | "reject") {
    setBusy(true);
    setError("");
    try {
      await api(`/api/questions/${id}/review`, "POST", { action, note });
      dialog.current?.close();
      router.refresh();
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status !== "published" && (
        <button
          type="button"
          disabled={busy}
          className="btn btn-primary btn-sm"
          onClick={() => review("publish")}
        >
          প্রকাশ করুন
        </button>
      )}
      {status !== "rejected" && (
        <button
          type="button"
          disabled={busy}
          className="btn btn-line btn-sm"
          onClick={() => dialog.current?.showModal()}
        >
          {status === "published" ? "প্রকাশ বন্ধ করুন" : "ফেরত দিন"}
        </button>
      )}
      {error && (
        <p role="alert" className="text-sm font-medium text-wrong">
          {error}
        </p>
      )}
      <dialog
        ref={dialog}
        aria-label="প্রশ্ন ফেরত"
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-lg p-6"
      >
        <h2 className="text-xl">প্রশ্নটি ফেরত দেবেন?</h2>
        <p className="mt-2 text-muted">এটি আর সবার জন্য দেখা যাবে না। লেখক ঠিক করে আবার জমা দিতে পারবেন।</p>
        <label className="mt-4 block">
          <span className="label">কী ঠিক করতে হবে (ঐচ্ছিক)</span>
          <textarea
            rows={3}
            className="field"
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className="btn btn-line" onClick={() => dialog.current?.close()}>
            থাক
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={busy}
            onClick={() => review("reject")}
          >
            ফেরত দিন
          </button>
        </div>
      </dialog>
    </div>
  );
}

/** সদস্যের ভূমিকা বদল ও নতুন পাসওয়ার্ড */
export function UserActions({ id, name, role }: { id: number; name: string; role: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function patch(body: object, done: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api(`/api/admin/users/${id}`, "PATCH", body);
      setMessage(done);
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={`${name}-এর ভূমিকা`}
          className="field w-auto"
          value={role}
          disabled={busy}
          onChange={(e) => patch({ role: e.target.value }, "ভূমিকা বদলেছে।")}
        >
          <option value="member">সদস্য</option>
          <option value="admin">অ্যাডমিন</option>
        </select>
        <button
          type="button"
          className="btn btn-sm text-omr hover:bg-omr-tint"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          নতুন পাসওয়ার্ড দিন
        </button>
      </div>
      {open && (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const password = String(new FormData(e.currentTarget).get("password") ?? "");
            void patch({ password }, "নতুন পাসওয়ার্ড সেট হয়েছে। সদস্যকে জানিয়ে দিন।");
          }}
        >
          <input
            name="password"
            autoComplete="off"
            aria-label="নতুন পাসওয়ার্ড"
            placeholder="অন্তত ৮ অক্ষর"
            className="field"
          />
          <button type="submit" disabled={busy} className="btn btn-primary">
            সেভ
          </button>
        </form>
      )}
      <div aria-live="polite" className="text-sm font-medium">
        {message && <p className="mt-1 text-correct">{message}</p>}
        {error && <p className="mt-1 text-wrong">{error}</p>}
      </div>
    </div>
  );
}
