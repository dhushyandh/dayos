import { AppState, Linking, Platform } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import * as Auth from "expo-local-authentication";
import { authenticate, openEnrollment } from "../src/core/device";
import { BiometricButton } from "../src/shared/BiometricButton";
jest.mock("../src/core/notices", () => ({ channels: jest.fn() }));
jest.mock("expo-notifications", () => ({ setNotificationHandler: jest.fn() }));
jest.mock("expo-haptics", () => ({ selectionAsync: async () => {} }));
jest.mock("expo-local-authentication", () => ({
  SecurityLevel: { BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 },
  hasHardwareAsync: jest.fn(),
  isEnrolledAsync: jest.fn(),
  getEnrolledLevelAsync: jest.fn(),
  supportedAuthenticationTypesAsync: jest.fn(),
  authenticateAsync: jest.fn(),
  cancelAuthenticate: jest.fn(),
}));
const auth = jest.mocked(Auth);
const initial = AppState.currentState;
beforeEach(() => {
  AppState.currentState = "active";
  auth.hasHardwareAsync.mockResolvedValue(true);
  auth.isEnrolledAsync.mockResolvedValue(true);
  auth.getEnrolledLevelAsync.mockResolvedValue(3);
  auth.supportedAuthenticationTypesAsync.mockResolvedValue([1]);
  auth.authenticateAsync.mockResolvedValue({ success: true });
  auth.cancelAuthenticate.mockResolvedValue(undefined);
});
afterEach(() => {
  AppState.currentState = initial;
  jest.useRealTimers();
  jest.restoreAllMocks();
  jest.clearAllMocks();
});
test.each([
  "Enable biometric lock",
  "Disable biometric lock",
  "Unlock DayOS",
] as const)(
  "%s only proceeds after a successful native result",
  async (purpose) => {
    const change = jest.fn();
    const label =
      purpose === "Unlock DayOS" ? "Unlock with biometrics" : purpose;
    await render(<BiometricButton purpose={purpose} onVerified={change} />);
    auth.authenticateAsync.mockResolvedValueOnce({
      success: false,
      error: "user_cancel",
    });
    await fireEvent.press(screen.getByText(label));
    expect(screen.getByText(/cancelled/)).toBeTruthy();
    expect(change).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText(label));
    expect(auth.authenticateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        promptMessage: purpose,
        promptSubtitle: "Use your fingerprint",
        disableDeviceFallback: true,
        cancelLabel: "Cancel",
      }),
    );
    expect(change).toHaveBeenCalledTimes(1);
  },
);
test("missing sensor, no enrollment and device PIN alone cannot enable lock", async () => {
  auth.hasHardwareAsync.mockResolvedValueOnce(false);
  expect(await authenticate("Enable biometric lock")).toMatchObject({
    ok: false,
    message: expect.stringMatching(/sensor/),
  });
  auth.isEnrolledAsync.mockResolvedValueOnce(false);
  expect(await authenticate("Enable biometric lock")).toMatchObject({
    ok: false,
    enroll: true,
  });
  auth.getEnrolledLevelAsync.mockResolvedValueOnce(1);
  expect(await authenticate("Enable biometric lock")).toMatchObject({
    ok: false,
    enroll: true,
  });
  expect(auth.authenticateAsync).not.toHaveBeenCalled();
});
test("a missing OEM feature flag does not veto an enrolled biometric", async () => {
  auth.supportedAuthenticationTypesAsync.mockResolvedValueOnce([]);
  auth.getEnrolledLevelAsync.mockResolvedValueOnce(2);
  expect(await authenticate("Unlock DayOS")).toEqual({ ok: true });
});
test("activity errors and lockout explain how to retry", async () => {
  auth.authenticateAsync.mockRejectedValueOnce(new Error("Missing Activity"));
  expect(await authenticate("Unlock DayOS")).toMatchObject({
    ok: false,
    message: expect.stringMatching(/Reopen/),
  });
  auth.authenticateAsync.mockResolvedValueOnce({
    success: false,
    error: "lockout",
  });
  expect(await authenticate("Unlock DayOS")).toMatchObject({
    ok: false,
    message: expect.stringMatching(/locked/),
  });
});
test("duplicate taps cannot overlap and a late background success is ignored", async () => {
  const watch = jest.spyOn(AppState, "addEventListener");
  let finish!: (r: { success: true }) => void;
  auth.authenticateAsync.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const first = authenticate("Unlock DayOS");
  await new Promise((resolve) => setImmediate(resolve));
  expect(await authenticate("Unlock DayOS")).toMatchObject({ ok: false });
  expect(auth.authenticateAsync).toHaveBeenCalledTimes(1);
  watch.mock.calls[0]![1]("background");
  finish({ success: true });
  expect(await first).toMatchObject({ ok: false });
  expect(auth.cancelAuthenticate).toHaveBeenCalled();
  expect(await authenticate("Unlock DayOS")).toEqual({ ok: true });
});
test("a stalled native call times out and the lock stays in place", async () => {
  jest.useFakeTimers();
  auth.authenticateAsync.mockImplementationOnce(() => new Promise(() => {}));
  const result = authenticate("Unlock DayOS");
  await jest.advanceTimersByTimeAsync(45000);
  expect(await result).toMatchObject({
    ok: false,
    message: expect.stringMatching(/did not complete/),
  });
  expect(auth.cancelAuthenticate).toHaveBeenCalled();
});
test("enrollment falls back to Android Security when direct settings are unavailable", async () => {
  const intent = jest.spyOn(Linking, "sendIntent").mockResolvedValue(undefined);
  if (Number(Platform.Version) >= 28)
    intent.mockRejectedValueOnce(new Error("unsupported"));
  expect(await openEnrollment()).toBe(true);
  expect(intent).toHaveBeenCalledWith("android.settings.SECURITY_SETTINGS");
});
