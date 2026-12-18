import { InputError } from "../core/ledger";
import { useState } from "react";
import { View } from "react-native";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Brand, brand } from "../shared/Brand";
import { AccountInput, Connection, initialize, Owner } from "../core/database";
import {
  Profile,
  currencies,
  modules,
  themes,
  parseMoney,
  accountTypes,
} from "../core/schema";
import { reminders, verify } from "../core/device";
import {
  FormGroup,
  FieldLabel,
  Button,
  Choices,
  Field,
  Page,
  Picture,
  Theme,
  Type,
} from "../shared/ui";
export function AccountForm({
  save,
  cancel,
}: {
  save: (a: AccountInput) => void;
  cancel: () => void;
}) {
  const [name, setName] = useState(""),
    [kind, setKind] = useState<AccountInput["kind"]>("Cash"),
    [amount, setAmount] = useState(""),
    [error, setError] = useState("");
  function submit() {
    if (!name.trim()) return setError("Give your account a name.");
    try {
      parseMoney(amount);
    } catch {
      return setError("Enter up to 12 digits and two decimal places.");
    }
    try {
      save({ name, amount, kind });
    } catch (e) {
      setError(
        e instanceof InputError
          ? e.message
          : "Could not save. Check your device storage and try again.",
      );
    }
  }
  return (
    <>
      <FormGroup>
        <Field
          label="Account name"
          value={name}
          onChangeText={setName}
          maxLength={48}
          placeholder="Everyday cash"
        />
        <FieldLabel>Account type</FieldLabel>
        <Choices values={accountTypes} value={kind} set={setKind} />
        <Field
          emphasis="amount"
          label="Opening balance"
          keyboardType="numbers-and-punctuation"
          value={amount}
          onChangeText={setAmount}
          placeholder="0.00"
        />
      </FormGroup>
      {!!error && <Type tone="accent">{error}</Type>}
      <Button label="Save account" onPress={submit} />
      <Button quiet label="Skip for now" onPress={cancel} />
    </>
  );
}
export function ModuleChoice({
  value,
  set,
}: {
  value: Profile["modules"];
  set: (v: Profile["modules"]) => void;
}) {
  return (
    <Choices
      values={modules}
      value={value}
      set={(v) =>
        set(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])
      }
    />
  );
}
export function Setup({
  connection,
  restore,
  finish,
}: {
  connection: Connection;
  restore?: React.ReactNode;
  finish: (owner: Owner) => void;
}) {
  const [restoreOpen, expandRestore] = useState(false);
  const [step, go] = useState(0),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [enabled, setEnabled] = useState(false);
  const { control, setValue } = useForm<Profile>({
    defaultValues: {
      name: "",
      currency: "INR",
      theme: "System",
      modules: ["Planner", "Finance", "Notes"],
      lock: false,
    },
  });
  const p = useWatch({ control }) as Profile;
  function next(n: number) {
    warn("");
    go(n);
  }
  function save(a?: AccountInput) {
    try {
      finish(initialize(connection, p, a));
    } catch {
      warn("Setup could not be saved. Try again.");
    }
  }
  async function permission(lock: boolean) {
    wait(true);
    warn("");
    try {
      if (lock) {
        if (await verify()) setValue("lock", true);
        else
          warn(
            "Set up biometrics in Android settings or continue without a lock.",
          );
      } else if (await reminders()) setEnabled(true);
      else
        warn("Notifications are off. You can enable them in Android settings.");
    } catch {
      warn("This option is unavailable. You can continue without it.");
    } finally {
      wait(false);
    }
  }
  return (
    <Theme mode={p.theme}>
      <Page key={step}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Brand />
          {step > 0 && (
            <Type kind="label" tone="sub">
              0{step} / 04
            </Type>
          )}
        </View>
        {step === 0 && (
          <>
            <Picture id="desk" ratio={1.5} />
            <View style={{ marginVertical: 8 }}>
              <Type kind="hero">Make room for</Type>
              <Type kind="italic" tone="accent">
                your day.
              </Type>
            </View>
            <Type tone="sub">
              Bring your plans, money and ideas together in one private
              notebook.
            </Type>
            <View style={{ flex: 1 }} />
            <Button
              label={"Set up " + brand.name + "  →"}
              onPress={() => next(1)}
            />
            {restore && (
              <Button
                quiet
                label={
                  restoreOpen ? "Hide restore" : "Restore encrypted backup"
                }
                onPress={() => expandRestore(!restoreOpen)}
              />
            )}
            {restoreOpen && restore}
            <Type kind="small" tone="sub">
              Works offline. No sign-up required.
            </Type>
          </>
        )}
        {step === 1 && (
          <>
            <Type kind="title">Let’s get acquainted.</Type>
            <Controller
              control={control}
              name="name"
              render={({ field }) => (
                <Field
                  label="What should we call you?"
                  maxLength={48}
                  value={field.value}
                  onChangeText={field.onChange}
                  autoCapitalize="words"
                />
              )}
            />
            <Type kind="label">Currency</Type>
            <Choices
              values={currencies}
              value={p.currency}
              set={(v) => setValue("currency", v)}
            />
            <Type kind="label">Appearance</Type>
            <Choices
              values={themes}
              value={p.theme}
              set={(v) => setValue("theme", v)}
            />
          </>
        )}
        {step === 2 && (
          <>
            <Picture id="books" />
            <Type kind="title">What goes on Today?</Type>
            <Type tone="sub">
              Choose the sections you want to see each morning. All five tabs
              stay available.
            </Type>
            <ModuleChoice
              value={p.modules}
              set={(v) => setValue("modules", v)}
            />
          </>
        )}
        {step === 3 && (
          <>
            <Type kind="title">On your terms.</Type>
            <Type tone="sub">
              Both options are voluntary. Reminders will need Android
              notification access.
            </Type>
            <Button
              quiet
              disabled={busy || enabled}
              label={enabled ? "Notifications enabled" : "Allow notifications"}
              onPress={() => permission(false)}
            />
            <Type tone="sub">
              Lock DayOS when you leave the app. Losing access to your enrolled
              biometrics could lock you out. Keep an encrypted backup and set a
              fallback PIN in More.
            </Type>
            <Button
              quiet
              disabled={busy}
              label={
                p.lock ? "Turn off biometric lock" : "Enable biometric lock"
              }
              onPress={() =>
                p.lock ? setValue("lock", false) : permission(true)
              }
            />
          </>
        )}
        {step === 4 && (
          <>
            <Picture id="wallet" ratio={2} />
            <Type kind="title">Your first account</Type>
            <Type tone="sub">
              Balances use {p.currency}. Add an account now or later in Finance.
            </Type>
            <AccountForm save={save} cancel={() => save()} />
          </>
        )}
        {!!error && <Type tone="accent">{error}</Type>}
        {step > 0 && step < 4 && (
          <Button
            disabled={busy}
            label="Continue  →"
            onPress={() =>
              step === 1 && !p.name.trim()
                ? warn("Enter your display name.")
                : next(step + 1)
            }
          />
        )}
        {step > 0 && (
          <Button
            disabled={busy}
            quiet
            label="Back"
            onPress={() => next(step - 1)}
          />
        )}
      </Page>
    </Theme>
  );
}
