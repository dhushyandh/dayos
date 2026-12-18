import { Alert, AppState, Linking, Platform } from "react-native";
import { channels } from "./notices";
import * as Auth from "expo-local-authentication";
import * as Notifications from "expo-notifications";
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});
export type Purpose =
  | "Enable biometric lock"
  | "Disable biometric lock"
  | "Unlock DayOS"
  | "Verify identity";
export type Result =
  { ok: true } | { ok: false; message: string; enroll?: boolean };
const problem = (message: string, enroll = false): Result => ({
  ok: false,
  message,
  enroll,
});
function failure(code: string): Result {
  switch (code) {
    case "not_enrolled":
      return problem(
        "Set a secure screen lock and enroll a fingerprint or face in Android settings. Then return and try again.",
        true,
      );
    case "passcode_not_set":
      return problem(
        "Set up a secure screen lock in Android settings first.",
        true,
      );
    case "user_cancel":
    case "user_fallback":
      return problem("Authentication cancelled. Nothing changed.");
    case "system_cancel":
    case "app_cancel":
      return problem(
        "Authentication interrupted. Return to DayOS and try again.",
      );
    case "lockout":
      return problem(
        "Android has locked biometrics. Unlock your phone with its PIN or password before retrying.",
      );
    case "authentication_failed":
      return problem("Biometric not recognized. Try again.");
    case "not_available":
      return problem(
        "Android can’t use the biometric sensor right now. Check device security settings and try again.",
        true,
      );
    case "timeout":
      return problem(
        "Android did not complete verification. Try again or reopen DayOS.",
      );
    default:
      return problem(
        "Android could not verify your identity. Check your sensor and retry.",
      );
  }
}
let pending = false;
async function prompt(purpose: Purpose, signal: AbortSignal): Promise<Result> {
  if (AppState.currentState !== "active") return failure("app_cancel");
  if (!(await Auth.hasHardwareAsync()))
    return problem(
      "Android reports no compatible biometric sensor on this device.",
    );
  const [types, enrolled, level] = await Promise.all([
    Auth.supportedAuthenticationTypesAsync(),
    Auth.isEnrolledAsync(),
    Auth.getEnrolledLevelAsync(),
  ]);
  if (!enrolled || level < Auth.SecurityLevel.BIOMETRIC_WEAK)
    return failure("not_enrolled");
  // Android may omit a vendor's feature flag even when BiometricManager can authenticate.
  const names = types
    .map(
      (t) =>
        ({
          [Auth.AuthenticationType.FINGERPRINT]: "fingerprint",
          [Auth.AuthenticationType.FACIAL_RECOGNITION]: "face",
          [Auth.AuthenticationType.IRIS]: "iris",
        })[t],
    )
    .filter(Boolean);
  if (signal.aborted || AppState.currentState !== "active")
    return failure("app_cancel");
  const result = await Auth.authenticateAsync({
    promptMessage: purpose,
    promptSubtitle: names.length
      ? "Use your " + names.join(" or ")
      : "Use an enrolled biometric",
    cancelLabel: "Cancel",
    disableDeviceFallback: true,
    biometricsSecurityLevel: "weak",
    requireConfirmation: true,
  });
  if (signal.aborted || AppState.currentState !== "active")
    return failure("app_cancel");
  return result.success ? { ok: true } : failure(result.error);
}
export async function authenticate(
  purpose: Purpose,
  external?: AbortSignal,
): Promise<Result> {
  if (pending) return problem("A biometric check is already running.");
  if (external?.aborted) return failure("app_cancel");
  pending = true;
  const controller = new AbortController();
  let finish!: (r: Result) => void;
  const stop = new Promise<Result>((resolve) => {
    finish = resolve;
  });
  function cancel(code: string) {
    if (controller.signal.aborted) return;
    controller.abort();
    finish(failure(code));
    void Auth.cancelAuthenticate().catch(() =>
      Alert.alert(
        "Could not close the Android biometric prompt",
        "Dismiss it with Android Back before trying again.",
      ),
    );
  }
  const abort = () => cancel("app_cancel");
  const listener = AppState.addEventListener("change", (s) => {
    if (s === "background") abort();
  });
  external?.addEventListener("abort", abort);
  const timer = setTimeout(() => cancel("timeout"), 45000);
  try {
    return await Promise.race([prompt(purpose, controller.signal), stop]);
  } catch (e) {
    const reason = e instanceof Error ? e.message : "";
    if (/activity|fragment/i.test(reason))
      return problem(
        "Android couldn’t attach the prompt to DayOS. Reopen the app and try again.",
      );
    if (/permission/i.test(reason))
      return problem(
        "This build lacks Android biometric access. Install an updated DayOS build.",
      );
    return problem(
      "The Android biometric service failed. Reopen DayOS or check for an updated native build.",
    );
  } finally {
    clearTimeout(timer);
    listener.remove();
    external?.removeEventListener("abort", abort);
    pending = false;
  }
}
export async function verify() {
  return (await authenticate("Verify identity")).ok;
}
export async function openEnrollment() {
  const actions = ["android.settings.SECURITY_SETTINGS"];
  if (Number(Platform.Version) >= 30)
    actions.unshift("android.settings.BIOMETRIC_ENROLL");
  else if (Number(Platform.Version) >= 28)
    actions.unshift("android.settings.FINGERPRINT_ENROLL");
  for (const action of actions) {
    try {
      await Linking.sendIntent(action);
      return true;
    } catch {
      if (action === "android.settings.SECURITY_SETTINGS") return false;
    }
  }
  return false;
}
export type Access = "granted" | "ask" | "blocked";
const subscribers = new Set<(value: Access) => void>();
export function subscribeAccess(fn: (value: Access) => void) {
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}
function permissionState(p: {
  granted: boolean;
  canAskAgain?: boolean;
}): Access {
  return p.granted ? "granted" : p.canAskAgain === false ? "blocked" : "ask";
}
export async function notificationAccess() {
  return permissionState(await Notifications.getPermissionsAsync());
}
let permissionRequest: Promise<boolean> | undefined;
async function ensurePermission() {
  let state = await notificationAccess();
  if (state === "ask") {
    await channels();
    state = permissionState(await Notifications.requestPermissionsAsync());
  }
  for (const update of subscribers) update(state);
  return state === "granted";
}
export function reminders() {
  return (permissionRequest ??= ensurePermission().finally(() => {
    permissionRequest = undefined;
  }));
}
