import { useState, useRef, useEffect } from "react";
import { Alert, Text, View } from "react-native";
import * as Updates from "expo-updates";
import * as App from "expo-application";
import { CloudDownload, CheckCircle2, ShieldAlert } from "lucide-react-native";
import { Button, Type, FormGroup, useColors } from "../shared/ui";
import { row } from "../shared/Mobile";
import { recordLaunch, type Launch } from "../core/updateHistory";

function Detail({ label, value }: { label: string; value: string }) {
  const colors = useColors();
  return (
    <View style={{ gap: 3 }}>
      <Type kind="small" tone="sub">
        {label}
      </Type>
      <Text
        selectable
        style={{ fontFamily: "Bold", fontSize: 15, color: colors.ink }}
      >
        {value}
      </Text>
    </View>
  );
}
function Controls() {
  const status = Updates.useUpdates(),
    lock = useRef(false),
    c = useColors();
  const [phase, set] = useState<
    "idle" | "check" | "fetch" | "ready" | "none" | "failed" | "restart"
  >("idle");
  const ready = status.isUpdatePending || phase === "ready";
  const downloading = status.isDownloading || phase === "fetch";
  const busy =
    downloading ||
    status.isChecking ||
    status.isRestarting ||
    phase === "check" ||
    phase === "restart";
  const error =
    phase === "failed" ||
    (phase === "idle" && (status.downloadError || status.checkError));
  const progress = Math.max(
    0,
    Math.min(100, Math.round((status.downloadProgress ?? 0) * 100)),
  );
  async function run(restart = false) {
    if (lock.current || busy) return;
    lock.current = true;
    try {
      if (restart) {
        set("restart");
        await Updates.reloadAsync();
        return;
      }
      set("check");
      const result = await Updates.checkForUpdateAsync();
      if (!result.isAvailable && !result.isRollBackToEmbedded) {
        set("none");
        return;
      }
      set("fetch");
      const next = await Updates.fetchUpdateAsync();
      set(next.isNew || next.isRollBackToEmbedded ? "ready" : "none");
    } catch {
      set("failed");
    } finally {
      lock.current = false;
    }
  }
  const Icon = error ? ShieldAlert : ready ? CheckCircle2 : CloudDownload;
  return (
    <FormGroup>
      <View style={{ ...row, gap: 10 }} accessibilityLiveRegion="polite">
        <Icon color={c.accent} size={24} />
        <View style={{ flex: 1 }}>
          <Type kind="section">
            {busy
              ? downloading
                ? "Downloading…"
                : phase === "restart"
                  ? "Restarting…"
                  : "Checking…"
              : ready
                ? "Ready to apply"
                : phase === "none"
                  ? "Up to date"
                  : "App updates"}
          </Type>
        </View>
      </View>
      {downloading && (
        <View
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: progress }}
          style={{ borderRadius: 8, height: 8, backgroundColor: c.muted }}
        >
          <View
            style={{
              width: `${progress}%`,
              height: 8,
              borderRadius: 8,
              backgroundColor: c.accent,
            }}
          />
        </View>
      )}
      <Type tone="sub">
        {error
          ? "Update interrupted. Check your connection and retry. Your local data stays on this device."
          : ready
            ? "Save your work before restarting. You can also fully close and reopen DayOS later."
            : "Only updates compatible with this build are downloaded. You can keep working offline."}
      </Type>
      {status.downloadedUpdate?.updateId && ready && (
        <Detail
          label="Downloaded update ID"
          value={status.downloadedUpdate.updateId}
        />
      )}
      <Button
        disabled={busy}
        label={
          ready
            ? "Restart to apply"
            : downloading
              ? "Downloading " + progress + "%"
              : "Check for updates"
        }
        onPress={() =>
          ready
            ? Alert.alert("Restart DayOS?", "Unsaved changes will be lost.", [
                { text: "Later", style: "cancel" },
                { text: "Restart", onPress: () => void run(true) },
              ])
            : void run()
        }
      />
      {status.lastCheckForUpdateTimeSinceRestart && (
        <Type kind="small" tone="sub">
          Last checked ·{" "}
          {status.lastCheckForUpdateTimeSinceRestart.toLocaleString()}
        </Type>
      )}
    </FormGroup>
  );
}
export function UpdateSettings() {
  const [history, set] = useState<Launch[] | null>([]);
  useEffect(() => {
    void recordLaunch().then(set, () => set(null));
  }, []);
  return (
    <>
      {Updates.isEnabled ? (
        <Controls />
      ) : (
        <Type tone="sub">
          OTA is unavailable in this installation. Use a release APK configured
          for updates.
        </Type>
      )}
      <FormGroup>
        <Type kind="section">This installation</Type>
        <Detail
          label="Installed version"
          value={`${App.nativeApplicationVersion ?? "Unknown"} · Build ${App.nativeBuildVersion ?? "Unknown"}`}
        />
        <Detail
          label="Runtime version"
          value={Updates.runtimeVersion ?? "Unavailable"}
        />
        <Detail
          label="Update channel"
          value={Updates.channel ?? "Unassigned"}
        />
        <Detail
          label="Running source"
          value={
            !Updates.isEnabled
              ? "Updates disabled"
              : Updates.isEmergencyLaunch
                ? "Recovery launch"
                : Updates.isEmbeddedLaunch
                  ? "Embedded in APK"
                  : "OTA update"
          }
        />
        <Detail
          label="Running update ID"
          value={Updates.updateId ?? "Unavailable"}
        />
        {Updates.isEmergencyLaunch && (
          <Type tone="accent">
            DayOS recovered from a launch failure. Check for a newer compatible
            update.
          </Type>
        )}
      </FormGroup>
      <FormGroup>
        <Type kind="section">Update history</Type>
        <Type kind="small" tone="sub">
          {history
            ? "Last eight distinct launches observed on this device."
            : "Local history unavailable."}
        </Type>
        {history?.map((item, i) => (
          <Detail
            key={i}
            label={item.source + " · " + new Date(item.time).toLocaleString()}
            value={item.id}
          />
        ))}
      </FormGroup>
    </>
  );
}
