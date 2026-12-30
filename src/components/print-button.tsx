"use client";

import { Printer } from "lucide-react";

/** ব্রাউজারের প্রিন্ট-ডায়ালগ খোলা */
export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn btn-primary btn-sm">
      <Printer className="size-4" aria-hidden />
      প্রিন্ট / PDF
    </button>
  );
}
