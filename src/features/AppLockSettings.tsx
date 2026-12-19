import { useState, useEffect } from "react";
import { Alert, AppState } from "react-native";
import { LockKeyhole } from "lucide-react-native";
import {
  backgroundPolicy,
  lockDelay,
  lockDelays,
  setLockDelay,
  verifyPin,
  type LockDelay,
} from "../core/access";
import { useSession, useSheet } from "../core/session";
import {
  FormGroup,
  Button,
  Field,
  Type,
  OptionRow,
  Choices,
} from "../shared/ui";
import { BiometricButton } from "../shared/BiometricButton";

export function AppLockSettings() {
  const {
      p,
      edit,
      c: { sql },
      refresh,
    } = useSession(),
    show = useSheet((s) => s.show);
  const settings = backgroundPolicy(sql),
    hasPin = !!settings.pin_id;
  const [confirm, request] = useState(false),
    [pin, setPin] = useState("");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") setPin("");
    });
    return () => sub.remove();
  }, []);
  function apply(delay: LockDelay) {
    try {
      setLockDelay(sql, delay);
      request(false);
      setPin("");
      refresh();
    } catch {
      Alert.alert("Could not save auto-lock settings.");
    }
  }
  function confirmPin() {
    setPin("");
    try {
      if (!verifyPin(sql, pin))
        return Alert.alert("Check your PIN or wait for the lockout to end.");
      apply("Only on launch");
    } catch {
      Alert.alert("Secure storage unavailable.");
    }
  }
  return (
    <>
      <FormGroup>
        <Type kind="section">App lock</Type>
        <Type tone="sub">
          {hasPin && p.lock
            ? "Unlock with either your PIN or biometrics."
            : hasPin
              ? "Only your DayOS PIN is required."
              : p.lock
                ? "Biometrics are required. Add a PIN for backup access."
                : "App lock is off. DayOS opens without a PIN or biometric prompt."}
        </Type>
        <OptionRow
          icon={LockKeyhole}
          label={hasPin ? "PIN lock · On" : "PIN lock · Off"}
          detail={hasPin ? "Change or turn off PIN" : "Set a 6–12 digit PIN"}
          onPress={() => show("Security")}
        />
        <Type kind="button">Biometric lock · {p.lock ? "On" : "Off"}</Type>
        <BiometricButton
          purpose={p.lock ? "Disable biometric lock" : "Enable biometric lock"}
          onVerified={() => edit({ ...p, lock: !p.lock })}
        />
      </FormGroup>
      {(hasPin || p.lock) && (
        <FormGroup>
          <Type kind="section">Auto-lock</Type>
          <Type tone="sub">
            DayOS locks on a fresh launch. Choose when to lock after switching
            apps.
          </Type>
          <Choices
            values={lockDelays}
            value={lockDelay(settings)}
            set={(value) => {
              if (value === "Only on launch" && !settings.launchOnly) {
                request(true);
                return;
              }
              apply(value);
            }}
          />
          {(confirm || settings.launchOnly) && (
            <Type tone="sub">
              Only on launch leaves DayOS unlocked when you switch apps. If
              Android closes DayOS, you’ll need to unlock it again.
            </Type>
          )}
          {confirm && (
            <>
              <Type kind="button">Verify to use Only on launch</Type>
              {hasPin && (
                <>
                  <Field
                    secureTextEntry
                    label="Current PIN"
                    value={pin}
                    onChangeText={setPin}
                    keyboardType="number-pad"
                    maxLength={12}
                  />
                  <Button
                    label="Confirm PIN"
                    disabled={pin.length < 6}
                    onPress={confirmPin}
                  />
                </>
              )}
              {p.lock && (
                <BiometricButton
                  purpose="Verify identity"
                  onVerified={() => apply("Only on launch")}
                />
              )}
              <Button
                quiet
                label="Cancel"
                onPress={() => {
                  setPin("");
                  request(false);
                }}
              />
            </>
          )}
        </FormGroup>
      )}
    </>
  );
}
