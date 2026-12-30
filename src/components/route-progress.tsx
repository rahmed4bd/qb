"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * নেভিগেশন-প্রগতি-বার: ভেতরের লিংকে ক্লিক করলেই ওপরে সরু ব্র্যান্ড-বার চলতে থাকে,
 * নতুন পাতা আসা মাত্র থামে। ধীর অনুরোধেও "টিপে কিছুই হলো না"-অনুভূতি থাকে না।
 */
export function RouteProgress() {
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);

  // নতুন পাতায় পৌঁছালে বার থামানো — পাথ-বদলের সরাসরি-প্রতিক্রিয়া
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setBusy(false), [pathname]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const anchor = (event.target as HTMLElement).closest("a");
      if (
        !anchor ||
        anchor.target === "_blank" ||
        anchor.origin !== window.location.origin ||
        !anchor.pathname ||
        (anchor.pathname === window.location.pathname && anchor.search === window.location.search)
      ) {
        return;
      }
      setBusy(true);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return <div aria-hidden className={`route-progress ${busy ? "on" : ""}`} />;
}
