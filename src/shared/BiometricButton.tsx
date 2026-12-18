import { useEffect, useRef, useState } from "react";
import { AppState, View } from "react-native";
import { authenticate, openEnrollment, type Purpose } from "../core/device";
import { Button, Type } from "./ui";

export function BiometricButton({
  purpose,
  onVerified,
  disabled,
  onBusy,
}: {
  purpose: Purpose;
  onVerified: () => void;
  disabled?: boolean;
  onBusy?: (busy: boolean) => void;
}) {
  const request = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false),
    [message, report] = useState(""),
    [enroll, offer] = useState(false);
  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [],
  );
  async function start() {
    if (request.current || disabled) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    onBusy?.(true);
    report("");
    offer(false);
    try {
      const result = await authenticate(purpose, controller.signal);
      if (controller.signal.aborted) return;
      if (!result.ok) {
        report(result.message);
        offer(!!result.enroll);
        return;
      }
      if (AppState.currentState !== "active") {
        report("Return to DayOS and try again.");
        return;
      }
      onVerified();
    } catch {
      report("Could not complete authentication. Reopen DayOS and retry.");
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
        onBusy?.(false);
      }
    }
  }
  return (
    <View style={{ gap: 8 }} accessibilityLiveRegion="polite">
      <Button
        quiet={purpose !== "Unlock DayOS"}
        disabled={disabled || busy}
        label={
          busy
            ? "Waiting for Android…"
            : purpose === "Unlock DayOS"
              ? "Unlock with biometrics"
              : purpose
        }
        onPress={start}
      />
      {!!message && <Type tone="accent">{message}</Type>}
      {enroll && (
        <Button
          quiet
          label="Open biometric settings"
          onPress={async () => {
            if (!(await openEnrollment()))
              report(
                "Open Android Settings → Security and enroll a fingerprint or face, then retry.",
              );
          }}
        />
      )}
    </View>
  );
}
