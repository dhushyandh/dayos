import { useEffect, useState } from "react";
import { AppState, Text, TextInput, View } from "react-native";
import { Fingerprint, LockKeyhole } from "lucide-react-native";
import type { SQLiteDatabase as DB } from "expo-sqlite";
import { policy, verifyPin } from "../core/access";
import { local } from "../core/local";
import { Mark } from "../shared/Brand";
import { Button, Page, useColors } from "../shared/ui";
import { BiometricButton } from "../shared/BiometricButton";

export function UnlockScreen({
  sql,
  biometric,
  unlock,
}: {
  sql: DB;
  biometric: boolean;
  unlock: () => void;
}) {
  const c = useColors(),
    hasPin = !!policy(sql).pin_id;
  const [usingPin, switchMode] = useState(!biometric),
    [pin, setPin] = useState(""),
    [error, report] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") setPin("");
    });
    return () => sub.remove();
  }, []);
  function submit() {
    if (pin.length < 6 || AppState.currentState !== "active") return;
    setPin("");
    try {
      if (verifyPin(sql, pin)) return unlock();
      const seconds = Math.ceil((policy(sql).retry - Date.now()) / 1000);
      report(
        seconds > 0
          ? "Too many attempts. Try again in " + seconds + " seconds."
          : "Incorrect PIN. Try again.",
      );
    } catch {
      report("Secure storage is unavailable. Please try again.");
    }
  }
  const Icon = usingPin ? LockKeyhole : Fingerprint;
  return (
    <Page>
      <View
        style={{
          flexGrow: 1,
          justifyContent: "center",
          maxWidth: 400,
          width: "100%",
          alignSelf: "center",
          gap: 24,
        }}
      >
        <View style={{ alignItems: "center", gap: 6 }}>
          <Mark size={48} name={local(sql).logo} />
          <Text
            style={{
              fontFamily: "Serif",
              fontSize: 28,
              color: c.ink,
              textAlign: "center",
            }}
          >
            DayOS
          </Text>
        </View>
        <View
          style={{
            backgroundColor: c.paper,
            borderColor: c.line,
            borderWidth: 1,
            borderRadius: 28,
            paddingHorizontal: 20,
            paddingVertical: 28,
            gap: 16,
          }}
        >
          <View
            style={{
              alignSelf: "center",
              alignItems: "center",
              justifyContent: "center",
              width: 76,
              height: 76,
              borderRadius: 38,
              backgroundColor: c.muted,
            }}
          >
            <Icon color={c.accent} size={36} strokeWidth={1.6} />
          </View>
          <Text
            accessibilityRole="header"
            style={{
              textAlign: "center",
              fontFamily: "Serif",
              fontSize: 28,
              color: c.ink,
            }}
          >
            {usingPin ? "Enter your PIN" : "Welcome back"}
          </Text>
          {usingPin ? (
            <>
              <TextInput
                accessibilityLabel="PIN"
                secureTextEntry
                keyboardType="number-pad"
                maxLength={12}
                autoComplete="off"
                autoCorrect={false}
                value={pin}
                onChangeText={(v) => {
                  setPin(v.replace(/\D/g, ""));
                  report("");
                }}
                onSubmitEditing={submit}
                returnKeyType="done"
                placeholder="DayOS PIN"
                placeholderTextColor={c.sub}
                style={{
                  textAlign: "center",
                  minHeight: 60,
                  padding: 10,
                  fontSize: pin ? 22 : 16,
                  letterSpacing: pin ? 4 : 0,
                  borderRadius: 16,
                  borderColor: c.line,
                  borderWidth: 1,
                  backgroundColor: c.bg,
                  color: c.ink,
                }}
              />
              {!!error && (
                <Text
                  accessibilityLiveRegion="polite"
                  style={{ textAlign: "center", color: c.accent, fontSize: 15 }}
                >
                  {error}
                </Text>
              )}
              <Button
                label="Unlock with PIN"
                disabled={pin.length < 6}
                onPress={submit}
              />
            </>
          ) : (
            <>
              <Text
                style={{
                  textAlign: "center",
                  color: c.sub,
                  fontFamily: "Sans",
                  fontSize: 16,
                }}
              >
                Verify your identity to open DayOS.
              </Text>
              <BiometricButton
                purpose="Unlock DayOS"
                onVerified={unlock}
                onBusy={setBusy}
              />
            </>
          )}
          {hasPin && biometric && (
            <Button
              quiet
              disabled={busy}
              label={usingPin ? "Use biometrics instead" : "Use PIN instead"}
              onPress={() => {
                setPin("");
                report("");
                switchMode(!usingPin);
              }}
            />
          )}
        </View>
      </View>
    </Page>
  );
}
