"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { FormTaxonomy } from "@/lib/taxonomy";

type Editor = {
  taxonomy: FormTaxonomy;
  isAdmin: boolean;
  notify: (message: string) => void;
};

const EditorContext = createContext<Editor | null>(null);

export const useEditor = () => useContext(EditorContext);

/** তালিকার ভেতরেই সম্পাদনার জন্য দরকারি তথ্য, আর কাজ শেষের ছোট বার্তা */
export function EditorProvider({
  taxonomy,
  isAdmin,
  children,
}: {
  taxonomy: FormTaxonomy;
  isAdmin: boolean;
  children: ReactNode;
}) {
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 6000);
    return () => clearTimeout(timer);
  }, [message]);

  const value = useMemo(
    () => ({ taxonomy, isAdmin, notify: setMessage }),
    [taxonomy, isAdmin],
  );

  return (
    <EditorContext.Provider value={value}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-20 z-40 flex justify-center md:bottom-6"
      >
        {message && (
          <p className="rounded-md bg-ink px-5 py-3 font-medium text-white shadow-lg">{message}</p>
        )}
      </div>
    </EditorContext.Provider>
  );
}
