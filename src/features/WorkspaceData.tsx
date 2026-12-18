import { useEffect, useRef, useState } from "react";
import { Alert, AppState } from "react-native";
import { Database, Trash2 } from "lucide-react-native";
import { addSampleData, hasWorkspaceData } from "../core/dataMaintenance";
import { clearRecords } from "../core/clearRecords";
import { verify } from "../core/device";
import { protectedJournal } from "../core/notes";
import { useSession, useSheet } from "../core/session";
import { Button, Field, FormGroup, Type } from "../shared/ui";

export function SampleDataSettings() {
  const {
    c: { sql },
    refresh,
  } = useSession();
  const filled = hasWorkspaceData(sql);
  return (
    <FormGroup>
      <Type kind="section">Sample data</Type>
      <Type tone="sub">
        Populate Finance, Planner, Notes, Habits, Focus and Workspace with
        fictional, editable records. Sample dates are based on today. No
        payments or AI requests are made; record reminders start off.
      </Type>
      {filled && (
        <Type tone="sub">
          Sample data can only be added to an empty workspace to avoid mixing it
          with your real records. Back up and clear records in Storage first if
          needed.
        </Type>
      )}
      <Button
        quiet
        icon={Database}
        disabled={filled}
        label="Add sample data"
        onPress={() =>
          Alert.alert(
            "Add sample data?",
            "This adds fictional records to your empty workspace. They will appear in your balances, charts, reports and calendar. Clear data in Storage to remove them.",
            [
              { text: "Cancel", style: "cancel" },
              {
                text: "Add sample data",
                onPress: () => {
                  if (AppState.currentState === "background") return;
                  try {
                    addSampleData(sql);
                    refresh();
                    Alert.alert(
                      "Sample data added",
                      "Explore the app and test the normal workflows.",
                    );
                  } catch {
                    Alert.alert(
                      "Sample data not added",
                      "Make sure your workspace is empty and try again.",
                    );
                  }
                },
              },
            ],
          )
        }
      />
    </FormGroup>
  );
}

export function ClearDataSettings() {
  const {
    c: { sql },
    p,
    refresh,
    restored,
  } = useSession();
  const { key, show } = useSheet();
  const [confirming, confirm] = useState(false);
  const [entry, setEntry] = useState("");
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const ready = () =>
    alive.current &&
    AppState.currentState !== "background" &&
    useSheet.getState().key === key;

  async function clear() {
    if (running.current || entry !== "CLEAR" || !ready()) return;
    running.current = true;
    setBusy(true);
    let committed = false;
    try {
      if (protectedJournal(sql) && !(await verify())) {
        Alert.alert(
          "Verification required",
          "Your protected journal has not been cleared.",
        );
        return;
      }
      if (!ready()) return;
      committed = await clearRecords(sql, ready);
      if (!committed) {
        refresh(); // Reconcile reminders if the page was closed mid-cancellation.
        return;
      }
      confirm(false);
      setEntry("");
      Alert.alert(
        "Data cleared",
        "Your records are empty. Profile, settings, sign-in and backups are unchanged.",
      );
      // Discard any old editors and re-run reminder reconciliation, like restore.
      if (restored) restored(p);
      else refresh();
    } catch {
      refresh();
      Alert.alert(
        committed ? "Data cleared. Reopen DayOS." : "Data was not cleared",
        committed
          ? "The records were removed but the screen could not refresh."
          : "Existing records are unchanged. Reopen DayOS and try again.",
      );
    } finally {
      running.current = false;
      if (alive.current) setBusy(false);
    }
  }

  return (
    <FormGroup>
      <Type kind="section">Clear data</Type>
      <Type tone="sub">
        Permanently remove all local workspace records, including transactions,
        tasks, notes, journal, habits, focus history, projects, attachments and
        their reminders. Your profile, preferences, Google sign-in, app lock and
        saved backups stay intact. This does not remove exported copies or reset
        the installation.
      </Type>
      {!confirming ? (
        <Button
          quiet
          destructive
          icon={Trash2}
          label="Clear data"
          onPress={() => confirm(true)}
        />
      ) : (
        <>
          <Type tone="accent">This cannot be undone without a backup.</Type>
          <Button
            quiet
            disabled={busy}
            label="Back up first"
            onPress={() => show("Backups")}
          />
          <Field
            label="Type CLEAR to confirm"
            value={entry}
            onChangeText={setEntry}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={5}
            editable={!busy}
          />
          <Button
            destructive
            disabled={busy || entry !== "CLEAR"}
            label={busy ? "Clearing…" : "Permanently clear records"}
            onPress={() => void clear()}
          />
          <Button
            quiet
            disabled={busy}
            label="Cancel"
            onPress={() => {
              confirm(false);
              setEntry("");
            }}
          />
        </>
      )}
    </FormGroup>
  );
}
