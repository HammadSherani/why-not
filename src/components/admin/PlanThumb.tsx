"use client";

import Image from "next/image";
import { useState } from "react";
import { CalendarDays } from "lucide-react";

/** Plan photo filling its parent. A cancelled plan's photos are deleted, so a missing image becomes an icon. */
export default function PlanThumb({ url, alt = "", sizes }: { url: string | undefined; alt?: string; sizes: string }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return (
      <span className="absolute inset-0 flex items-center justify-center text-black/30 dark:text-white/30">
        <CalendarDays size={18} strokeWidth={1.8} />
      </span>
    );
  }
  return <Image src={url} alt={alt} fill sizes={sizes} className="object-cover" onError={() => setFailed(true)} />;
}
