import { useEffect, useState } from "react";
import { AppState } from "react-native";

export function useClock(interval = 30000) {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    if (!interval) return;
    const refresh = () => set(Date.now());
    const timer = setInterval(refresh, interval);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [interval]);
  return now;
}
