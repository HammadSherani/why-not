"use client";

import { useEffect, useState } from "react";

/** The current time, ticking each minute, for "5 minutes ago". 0 until mounted (never read the clock during render). */
export function useNow() {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
