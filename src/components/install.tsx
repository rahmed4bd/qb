"use client";

import { Download } from "lucide-react";
import { useEffect, useState } from "react";

type InstallEvent = Event & { prompt: () => Promise<void> };

export function RegisterServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}

/** ব্রাউজার ইনস্টল করতে দিলে তবেই বোতামটি দেখা যায় */
export function InstallButton() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setEvent(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) {
    return <p className="mt-6 font-semibold text-correct">অ্যাপ বসানো হয়েছে। হোম স্ক্রিনে দেখুন।</p>;
  }
  if (!event) return null;
  return (
    <button
      type="button"
      className="btn btn-primary mt-6"
      onClick={async () => {
        await event.prompt();
        setEvent(null);
      }}
    >
      <Download className="size-5" aria-hidden />
      এখনই অ্যাপ বসান
    </button>
  );
}
