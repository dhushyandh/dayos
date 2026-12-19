import { saved } from "../shared/feedback";
import { useEffect, useState, useRef } from "react";
import { Alert, AppState } from "react-native";
import { openDatabaseSync } from "expo-sqlite";
import { Connection, Owner } from "../core/database";
import { profiles } from "../core/schema";
import { stage, csv, jsonExport } from "../core/portable";
import {
  localCopy,
  copies,
  pickFile,
  exportFile,
  readCopy,
  pendingFile,
  clearFile,
} from "../core/files";
import { appearance, customize } from "../core/appearance";
import { verify } from "../core/device";
import { protectedJournal } from "../core/notes";
import { useStyle, Button, Field, Type, Choices, Row } from "../shared/ui";
import { changePin, policy } from "../core/access";
import { useSession } from "../core/session";
export function PinSettings() {
  const {
      c: { sql },
      refresh,
      p: owner,
    } = useSession(),
    p = policy(sql);
  const [old, prior] = useState(""),
    [pin, set] = useState(""),
    [repeat, confirm] = useState("");
  const [removing, removePin] = useState(false);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        prior("");
        set("");
        confirm("");
      }
    });
    return () => sub.remove();
  }, []);
  async function save(remove = false) {
    if (!remove && (!/^\d{6,12}$/.test(pin) || pin !== repeat))
      return Alert.alert("Enter the same 6–12 digits twice.");
    try {
      if (!p.pin_id && owner.lock && !(await verify()))
        throw Error("Verify biometrics");
      changePin(sql, old, remove ? "" : pin);
      prior("");
      set("");
      confirm("");
      removePin(false);
      refresh();
      saved(remove ? "PIN removed" : "PIN saved");
    } catch {
      Alert.alert(
        "Could not change PIN",
        "Check the current PIN and retry after any lockout.",
      );
    }
  }
  return (
    <>
      <Type kind="section">{p.pin_id ? "Manage PIN" : "Enable PIN lock"}</Type>
      {!!p.pin_id && (
        <Choices
          values={["Change PIN", "Turn off PIN"] as const}
          value={removing ? "Turn off PIN" : "Change PIN"}
          set={(v) => {
            removePin(v === "Turn off PIN");
            prior("");
            set("");
            confirm("");
          }}
        />
      )}
      <Type tone="sub">
        Use a unique PIN. Losing it and biometric access may lock you out. Keep
        an encrypted backup separately.
      </Type>
      {!!p.pin_id && (
        <Field
          label="Current PIN"
          value={old}
          onChangeText={prior}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={12}
        />
      )}
      {removing && p.pin_id ? (
        <>
          <Type tone="sub">
            {owner.lock
              ? "Biometric lock will stay on."
              : "Turning off your PIN will leave DayOS without an app lock."}
          </Type>
          <Button
            destructive
            disabled={old.length < 6}
            label="Disable PIN lock"
            onPress={() => save(true)}
          />
        </>
      ) : (
        <>
          <Field
            label="New PIN · 6–12 digits"
            value={pin}
            onChangeText={set}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={12}
          />
          <Field
            label="Repeat PIN"
            value={repeat}
            onChangeText={confirm}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={12}
          />
          <Button
            label={p.pin_id ? "Save PIN" : "Enable PIN lock"}
            onPress={() => save()}
          />
        </>
      )}
    </>
  );
}
export function DataTools({
  c,
  finish,
  initial = false,
  refresh = () => {},
}: {
  c: Connection;
  finish: (owner: Owner) => void;
  initial?: boolean;
  refresh?: () => void;
}) {
  const hour12 = useStyle().clock === "12-hour";
  const sql = c.sql,
    [pass, enter] = useState(""),
    [again, repeat] = useState(""),
    [busy, wait] = useState(false),
    [source, choose] = useState(() => (pendingFile() ? "picked" : "")),
    [tick, update] = useState(0);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  function ready() {
    return live.current && AppState.currentState !== "background";
  }
  function clean() {
    enter("");
    repeat("");
    clearFile();
    choose("");
    update(tick + 1);
    refresh();
  }
  async function run(f: () => Promise<void>) {
    if (busy) return;
    wait(true);
    try {
      await f();
    } catch {
      Alert.alert(
        "Could not complete the operation",
        "Check the passphrase, file, storage space and permissions. Use a DayOS v1 archive up to 8 MiB before encryption.",
      );
    } finally {
      wait(false);
    }
  }
  function restore() {
    if (!source) return;
    void run(async () => {
      if (!initial && protectedJournal(sql) && !(await verify()))
        throw Error("Journal verification required");
      if (!ready()) return;
      const tmp = openDatabaseSync(":memory:", { useNewConnection: true });
      let checked: ReturnType<typeof stage>;
      try {
        checked = stage(
          source === "picked" ? pendingFile() : readCopy(source),
          pass,
          tmp,
        );
      } finally {
        tmp.closeSync();
      }
      if (!ready()) return;
      Alert.alert(
        "Restore " + checked.count + " records?",
        initial
          ? "This will import the verified backup. Configure a new device lock afterwards."
          : "This replaces all current records. A verified safety copy will be stored on this device using the entered backup passphrase. The current app lock stays in place.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Restore",
            style: "destructive",
            onPress: () => {
              if (!ready()) return;
              let committed = false;
              try {
                const safety = initial
                  ? undefined
                  : { file: readCopy(localCopy(sql, pass, "Safety")), pass };
                checked.apply(sql, safety);
                committed = true;
                clearFile();
                finish(c.db.select().from(profiles).get()!);
                Alert.alert(
                  "Restore complete",
                  "Review notification permissions, device protection and payment plans.",
                );
              } catch {
                Alert.alert(
                  committed
                    ? "Restore saved. Reopen DayOS."
                    : "Restore stopped",
                  committed
                    ? "The data was replaced but the screen could not refresh."
                    : "Check storage space and the backup. Existing records were not replaced.",
                );
              }
            },
          },
        ],
      );
    });
  }
  function share(ext: "csv" | "json") {
    Alert.alert(
      "Export unencrypted " + ext.toUpperCase() + "?",
      ext === "csv"
        ? "This file contains financial history and account names. Anyone with access can read it."
        : "This includes sensitive records, notes and contact details. Journal entries, recent searches and attachments are excluded.",
      [
        { text: "Cancel" },
        {
          text: "Export",
          onPress: () =>
            void run(async () => {
              if (
                await exportFile(
                  ext === "csv" ? csv(sql) : jsonExport(sql),
                  ext,
                )
              )
                saved("Export verified");
            }),
        },
      ],
    );
  }
  return (
    <>
      <Type kind="section">Encrypted backups</Type>
      <Type tone="sub">
        Keep your recovery passphrase somewhere safe. DayOS cannot recover it.
        Local copies disappear if you uninstall. Export a copy to a separate
        location.
      </Type>
      <Button
        quiet
        disabled={busy}
        label="Choose backup file"
        onPress={() =>
          void run(async () => {
            if (await pickFile()) choose("picked");
          })
        }
      />
      {(!!source || !initial) && (
        <>
          <Type>
            {source
              ? "Restore selected backup"
              : "Create a backup · up to 8 MiB"}
          </Type>
          <Field
            label="Recovery passphrase · 12–256 characters"
            value={pass}
            onChangeText={enter}
            secureTextEntry
            maxLength={256}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {!source && (
            <Field
              label="Repeat passphrase"
              value={again}
              onChangeText={repeat}
              secureTextEntry
              maxLength={256}
              autoCapitalize="none"
              autoCorrect={false}
            />
          )}
          {source ? (
            <>
              <Button
                disabled={busy || pass.trim().length < 12}
                label="Validate backup"
                onPress={restore}
              />
              <Button quiet label="Clear selection" onPress={clean} />
            </>
          ) : (
            <Button
              disabled={busy || pass.trim().length < 12 || pass !== again}
              label="Save encrypted copy"
              onPress={() =>
                void run(async () => {
                  if (protectedJournal(sql) && !(await verify()))
                    throw Error("Journal verification required");
                  if (!ready()) return;
                  localCopy(sql, pass, "Backup");
                  clean();
                  Alert.alert(
                    "Verified local backup",
                    "Use Export below to save it outside DayOS.",
                  );
                })
              }
            />
          )}
        </>
      )}
      {!initial && (
        <>
          <Type kind="section">Remind me on Today</Type>
          <Choices
            values={["Off", "Weekly", "30 days"]}
            value={
              appearance(sql).backup_days === 7
                ? "Weekly"
                : appearance(sql).backup_days
                  ? "30 days"
                  : "Off"
            }
            set={(v) => {
              customize(sql, {
                ...appearance(sql),
                backup_days: v === "Weekly" ? 7 : v === "Off" ? 0 : 30,
              });
              refresh();
            }}
          />
          <Type kind="section">Local history</Type>
          {copies(sql).map((r) => (
            <Row key={r.id}>
              <Type>
                {r.kind} ·{" "}
                {new Date(r.created).toLocaleString("en-IN", { hour12 })} ·{" "}
                {Math.ceil(r.bytes / 1024)} KB
              </Type>
              <Button
                quiet
                disabled={busy}
                label="Export"
                onPress={() =>
                  void run(async () => {
                    if (await exportFile(readCopy(r.id), "dayos"))
                      saved("Export verified");
                  })
                }
              />
              <Button
                quiet
                disabled={busy}
                label="Select to restore"
                onPress={() => {
                  clean();
                  choose(r.id);
                }}
              />
            </Row>
          ))}
          <Type kind="section">Unencrypted exports</Type>
          <Row>
            <Button quiet label="Finance CSV" onPress={() => share("csv")} />
            <Button quiet label="Records JSON" onPress={() => share("json")} />
          </Row>
        </>
      )}
    </>
  );
}
