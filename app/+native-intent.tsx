import { Alert } from "react-native";
import { finishLogin } from "../src/core/aiSession";

export function redirectSystemPath({
  path,
}: {
  path: string;
  initial: boolean;
}) {
  if (!path.startsWith("dayos://ai-return")) return path;
  const ticket =
    /^dayos:\/\/ai-return\?ticket=([\w-]{43})$/.exec(path)?.[1] ?? "";
  // Never put the short-lived ticket in router history. Root still enforces app lock.
  void finishLogin(ticket)
    .catch(() => false)
    .then((ok) =>
      Alert.alert(
        "Write Assist",
        ok
          ? "Google sign-in complete."
          : "Sign-in expired or unavailable. Try again in General.",
      ),
    );
  return "/";
}
