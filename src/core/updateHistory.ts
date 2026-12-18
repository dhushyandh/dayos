import * as Store from "expo-secure-store";
import * as Updates from "expo-updates";

const key = "dayos.ota.launches.v1";
export type Launch = {
  id: string;
  runtime: string;
  time: number;
  source: string;
};
export function remember(previous: Launch[], next: Launch) {
  const last = previous[0];
  if (
    last?.id === next.id &&
    last.runtime === next.runtime &&
    last.source === next.source
  )
    return previous;
  return [next, ...previous].slice(0, 8);
}
let launches: Promise<Launch[]> | undefined;
export function recordLaunch() {
  return (launches ??= (async () => {
    if (!Updates.isEnabled) return [];
    const raw = await Store.getItemAsync(key);
    const items: Launch[] = raw ? JSON.parse(raw) : [];
    const history = remember(items, {
      id: Updates.updateId ?? "embedded",
      runtime: Updates.runtimeVersion ?? "unknown",
      source: Updates.isEmergencyLaunch
        ? "Recovery"
        : Updates.isEmbeddedLaunch
          ? "Embedded"
          : "OTA",
      time: Date.now(),
    });
    if (history !== items)
      await Store.setItemAsync(key, JSON.stringify(history));
    return history;
  })());
}
