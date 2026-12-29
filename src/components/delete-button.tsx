"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, errorText } from "@/lib/client";

/** মোছার আগে নিশ্চিত করে নেয় */
export function DeleteButton({
  endpoint,
  title,
  detail,
  redirectTo,
  onDeleted,
  label = "মুছুন",
}: {
  endpoint: string;
  title: string;
  detail: string;
  redirectTo?: string;
  onDeleted?: () => void;
  label?: string;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await api(endpoint, "DELETE");
      dialog.current?.close();
      onDeleted?.();
      if (redirectTo) router.push(redirectTo);
      router.refresh();
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-sm text-wrong hover:bg-wrong-tint"
        onClick={() => {
          setError("");
          dialog.current?.showModal();
        }}
      >
        <Trash2 className="size-4" aria-hidden />
        {label}
      </button>
      <dialog
        ref={dialog}
        aria-label={title}
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-lg p-6"
      >
        <h2 className="text-xl">{title}</h2>
        <p className="mt-2 text-muted">{detail}</p>
        {error && (
          <p role="alert" className="mt-3 font-medium text-wrong">
            {error}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className="btn btn-line" onClick={() => dialog.current?.close()}>
            থাক
          </button>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={remove}>
            {busy ? "মুছছে…" : "মুছে ফেলুন"}
          </button>
        </div>
      </dialog>
    </>
  );
}
