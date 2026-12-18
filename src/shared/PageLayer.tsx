import { type ReactNode, useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import type { PageParams } from "../core/session";
import { useColors } from "./ui";

const opaquePages = new Set<PageParams["mode"]>([
  "Journal",
  "Security",
  "Privacy",
  "Backups",
  "Storage",
  "Edit profile",
  "Profile",
]);
export function usePageBlur(pages: PageParams[]) {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "web" || !window.matchMedia) return;
    const query = window.matchMedia(
      "(prefers-reduced-transparency: reduce), (forced-colors: active)",
    );
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const supported =
    Platform.OS === "android"
      ? Number(Platform.Version) >= 31
      : Platform.OS === "web" &&
        typeof CSS !== "undefined" &&
        CSS.supports("filter", "blur(1px)");
  return (
    supported &&
    !reduced &&
    pages.length > 0 &&
    !pages.slice(-2).some((page) => opaquePages.has(page.mode))
  );
}

// Never apply a filter or opacity to foreground content. Older pages stay
// mounted to retain scroll and draft state but only the direct parent paints.
export function PageLayer({
  depth,
  blur,
  children,
}: {
  depth: number;
  blur: boolean;
  children: ReactNode;
}) {
  const c = useColors(),
    active = depth === 0,
    behind = depth === 1 && blur;
  const web = Platform.OS === "web" ? { inert: !active } : undefined;
  return (
    <View
      {...web}
      collapsable={false}
      pointerEvents={active ? "auto" : "none"}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? "auto" : "no-hide-descendants"}
      style={[
        StyleSheet.absoluteFill,
        {
          display: active || behind ? "flex" : "none",
          backgroundColor:
            active && blur ? c.bg + (c.night ? "BD" : "A6") : c.bg,
          filter: behind ? "blur(16px)" : undefined,
        },
      ]}
    >
      {children}
    </View>
  );
}
