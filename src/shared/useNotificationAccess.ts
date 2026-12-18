import { useEffect, useState } from "react";
import { AppState } from "react-native";
import {
  notificationAccess,
  subscribeAccess,
  type Access,
} from "../core/device";

// Read the OS grant, never infer it from a reminder or a saved preference.
export function useNotificationAccess(active = true) {
  const [access, set] = useState<Access | "checking" | "unknown">("checking");
  useEffect(() => {
    if (!active) return;
    let revision = 0;
    const update = (value: Access) => {
      revision++;
      set(value);
    };
    const off = subscribeAccess(update);
    function check() {
      const id = ++revision;
      void notificationAccess().then(
        (value) => {
          if (id === revision) set(value);
        },
        () => {
          if (id === revision) set("unknown");
        },
      );
    }
    check();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") check();
    });
    return () => {
      revision++;
      off();
      sub.remove();
    };
  }, [active]);
  return access;
}
