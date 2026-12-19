import { photoURI, photoSizeError } from "../core/photo";
import { Label, row } from "../shared/Mobile";
import { Emblem } from "../shared/Records";
import { SampleDataSettings, ClearDataSettings } from "./WorkspaceData";
import { UpdateSettings } from "./Updates";
import { endpoint, errors as writingErrors } from "../core/writing";
import { WritingField, WriteAccessSettings } from "../shared/WriteAssist";
import { languages, tones } from "../../backend/contract";
import {
  AlarmClock,
  Clock3,
  BookOpen,
  Palette,
  Check,
  Camera,
  UserRound,
  Mail,
  Phone,
  BriefcaseBusiness,
  PenLine,
} from "lucide-react-native";
import { useState, type MutableRefObject } from "react";
import licenses from "../shared/licenses.json";
import {
  Alert,
  Text,
  Image,
  Linking,
  Platform,
  Share,
  View,
} from "react-native";
import { File, Paths } from "expo-file-system";
import { getDocumentAsync } from "expo-document-picker";
import {
  avatar,
  local,
  Local,
  priority,
  saveLocal,
  savePersonal,
  startup,
  summary,
  usage,
} from "../core/local";
import { useSession, useSheet } from "../core/session";
import { currencies } from "../core/schema";
import {
  FormGroup,
  Dropdown as WritingDropdown,
  OptionRow,
  FieldLabel,
  Button,
  Type,
  Choices,
  Picture,
  useColors,
} from "../shared/ui";
import { brand, Brand } from "../shared/Brand";
import { Pick } from "./finance/TransactionForm";
import { AppLockSettings } from "./AppLockSettings";

export const groups = [
  "Profile",
  "General",
  "App updates",
  "Privacy",
  "Storage",
  "Help",
  "About",
] as const;
export type Group = (typeof groups)[number];
const system = () =>
  Linking.openSettings().catch(() =>
    Alert.alert("Open Android Settings → Apps → " + brand.name),
  );
function Avatar({ name, image }: { name: string; image: string }) {
  const c = useColors();
  return image ? (
    <Image
      resizeMethod="resize"
      source={{ uri: image }}
      accessibilityLabel="Profile photo"
      style={{ height: 88, width: 88, borderRadius: 44 }}
    />
  ) : (
    <View
      style={{
        backgroundColor: c.paper,
        borderColor: c.line,
        borderWidth: 1,
        borderRadius: 44,
        minHeight: 88,
        minWidth: 88,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Type kind="title" tone="accent">
        {name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((x) => Array.from(x)[0])
          .join("")
          .toUpperCase() || "?"}
      </Type>
    </View>
  );
}
function Personal({ dirty: dirtyRef }: { dirty: MutableRefObject<boolean> }) {
  const {
      p,
      c: { sql },
      profileSaved,
      edit,
    } = useSession(),
    [draft, set] = useState(() => ({
      ...local(sql),
      name: p.name,
      image: avatar(sql),
    })),
    [busy, wait] = useState(false),
    [photoError, photoWarning] = useState(""),
    [status, report] = useState(""),
    { mode, show, back, key } = useSheet(),
    editing = mode === "Edit profile";
  const activity = summary(sql),
    c = useColors();
  function change(patch: Partial<typeof draft>) {
    dirtyRef.current = true;
    set((old) => ({ ...old, ...patch }));
    report("");
  }
  async function pick() {
    if (busy) return;
    wait(true);
    photoWarning("");
    try {
      const res = await getDocumentAsync({
        type: "image/*",
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled) return;
      const file = new File(res.assets[0]!.uri);
      try {
        const issue = photoSizeError(file.size);
        if (issue) {
          photoWarning(issue);
          return;
        }
        const { width, height } = await Image.getSize(file.uri);
        if (!width || !height) throw Error();
        const uri = photoURI(
          await file.base64(),
          res.assets[0]?.mimeType || file.type,
        );
        change({ image: uri });
      } finally {
        if (
          file.exists &&
          file.uri.startsWith(Paths.cache.uri.replace(/\/?$/, "/"))
        ) {
          try {
            file.delete();
          } catch {
            photoWarning(
              (message) =>
                message || "The temporary copy could not be removed.",
            );
          }
        }
      }
    } catch {
      photoWarning(
        "DayOS couldn’t open this photo. Try a different image saved on this device.",
      );
    } finally {
      wait(false);
    }
  }
  function save() {
    try {
      savePersonal(sql, p.id, draft.name, draft, draft.image);
      const next = { ...p, name: draft.name.trim() };
      (profileSaved ?? edit)(next);
      dirtyRef.current = false;
      back(key);
    } catch {
      report(
        "Check your name, email and phone number, then try again. If they are correct, check available storage.",
      );
    }
  }
  return (
    <>
      <View style={{ alignItems: "center", gap: 6 }}>
        <Picture id="hills" ratio={3.6} />
        <View
          style={{
            marginTop: -46,
            borderRadius: 56,
            backgroundColor: c.paper,
            padding: 4,
          }}
        >
          <Avatar image={draft.image} name={draft.name} />
        </View>
        <Label font="Serif" size={28} style={{ textAlign: "center" }}>
          {draft.name.trim() || "Your profile"}
        </Label>
        {!!draft.occupation && (
          <Label
            font="Bold"
            size={15}
            color={c.accent}
            style={{ textAlign: "center" }}
          >
            {draft.occupation}
          </Label>
        )}
        <Label size={13} color={c.sub}>
          Since{" "}
          {new Date(p.created).toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric",
          })}
        </Label>
      </View>
      {editing ? (
        <>
          <FormGroup>
            <Type kind="small" tone="sub">
              Choose a photo your device can open, up to 10 MB.
            </Type>
            <Button
              quiet
              disabled={busy}
              icon={Camera}
              label={
                busy
                  ? "Opening…"
                  : draft.image
                    ? "Replace photo"
                    : "Choose photo"
              }
              onPress={pick}
            />
            {!!photoError && (
              <View accessibilityLiveRegion="polite">
                <Type tone="accent">{photoError}</Type>
              </View>
            )}
            {!!draft.image && (
              <Button
                quiet
                destructive
                label="Remove photo"
                disabled={busy}
                onPress={() => {
                  photoWarning("");
                  change({ image: "" });
                }}
              />
            )}
          </FormGroup>
          <FormGroup>
            <Type kind="section">Personal details</Type>
            {(
              [
                ["name", "Display name", 48],
                ["email", "Email", 254],
                ["phone", "Phone", 25],
                ["occupation", "Occupation", 80],
                ["bio", "Bio", 280],
              ] as const
            ).map(([k, label, max]) => (
              <WritingField
                writing={k === "bio" ? "Bio" : undefined}
                key={k}
                icon={
                  {
                    name: UserRound,
                    email: Mail,
                    phone: Phone,
                    occupation: BriefcaseBusiness,
                    bio: PenLine,
                  }[k]
                }
                label={label + (k === "name" ? "" : " · optional")}
                maxLength={max}
                value={draft[k]}
                multiline={k === "bio"}
                keyboardType={
                  k === "phone"
                    ? "phone-pad"
                    : k === "email"
                      ? "email-address"
                      : "default"
                }
                autoCapitalize={k === "email" ? "none" : "sentences"}
                onChangeText={(v) => change({ [k]: v })}
              />
            ))}
          </FormGroup>
          <Button
            icon={Check}
            label="Save profile"
            disabled={!draft.name.trim() || busy}
            onPress={save}
          />
        </>
      ) : (
        <>
          {!!draft.bio && <Type>{draft.bio}</Type>}
          <Button
            icon={PenLine}
            label="Edit profile"
            onPress={() => show("Edit profile")}
          />
          {draft.email || draft.phone ? (
            <FormGroup>
              {(
                [
                  [Mail, "Email", draft.email],
                  [Phone, "Phone", draft.phone],
                ] as const
              ).map(([Icon, label, value]) =>
                value ? (
                  <View key={label} style={{ ...row, gap: 12 }}>
                    <Emblem icon={Icon} tint="sage" />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Type kind="small" tone="sub">
                        {label}
                      </Type>
                      <Type>{value}</Type>
                    </View>
                  </View>
                ) : null,
              )}
            </FormGroup>
          ) : null}
          <Type kind="section">Your activity</Type>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {(
              [
                ["Tasks completed", activity.tasks],
                ["Notes", activity.notes],
                ["Focus minutes", activity.minutes],
                ["Habit logs", activity.logs],
                ["Ledger entries", activity.payments],
              ] as const
            ).map(([label, n]) => (
              <View
                key={label}
                style={{
                  flexGrow: 1,
                  flexBasis: 126,
                  padding: 14,
                  borderRadius: 18,
                  backgroundColor: c.paper,
                  gap: 4,
                }}
              >
                <Label font="Serif" size={27} color={c.accent}>
                  {n.toLocaleString("en-IN")}
                </Label>
                <Type kind="small" tone="sub">
                  {label}
                </Type>
              </View>
            ))}
          </View>
        </>
      )}
      {!!status && <Type tone="accent">{status}</Type>}
      <Type tone="sub">
        Photo, contact details, bio, occupation and preferences are stored on
        this installation. Portable backups include your display name only from
        this form.
      </Type>
    </>
  );
}
export function Settings({
  group,
  dirty,
}: {
  group: Group;
  dirty: MutableRefObject<boolean>;
}) {
  const {
      p,
      c: { sql },
      refresh,
      edit,
      wallets,
    } = useSession(),
    show = useSheet((s) => s.show);
  const colors = useColors();
  const [expanded, expand] = useState("");
  const d = local(sql);
  function apply(changes: Partial<Local>) {
    try {
      saveLocal(sql, { ...d, ...changes });
      refresh();
    } catch {
      Alert.alert("Could not save preferences.");
    }
  }
  if (group === "Profile") return <Personal dirty={dirty} />;
  if (group === "App updates") return <UpdateSettings />;
  if (group === "General")
    return (
      <>
        <FormGroup>
          <Type kind="section">Write Assist</Type>
          <Type tone="sub">
            Optional online suggestions by Google Gemini. Each time you send,
            the text you review, writing task, field type, language and tone go
            through the DayOS server to Google. Network providers also receive
            connection information. Avoid sensitive content. Offline editing
            always works.
          </Type>
          <Button
            quiet
            label={
              d.writeEnabled ? "Disable Write Assist" : "Enable Write Assist"
            }
            onPress={() => apply({ writeEnabled: !d.writeEnabled })}
          />
          <WriteAccessSettings />
          {d.writeEnabled && (
            <>
              {!endpoint && (
                <Type tone="accent">{writingErrors.unavailable}</Type>
              )}
              <WritingDropdown
                label="Preferred output language"
                values={languages}
                value={d.writeLanguage}
                set={(writeLanguage) => apply({ writeLanguage })}
              />
              <WritingDropdown
                label="Writing tone"
                values={tones}
                value={d.writeTone}
                set={(writeTone) => apply({ writeTone })}
              />
            </>
          )}
        </FormGroup>
        <FormGroup>
          <Type kind="section">Region</Type>
          <FieldLabel>Language · English</FieldLabel>
          <FieldLabel>Currency</FieldLabel>
          {wallets.length ? (
            <Type tone="sub">
              {p.currency} · Fixed once an account exists to preserve ledger
              amounts.
            </Type>
          ) : (
            <Choices
              values={currencies}
              value={p.currency}
              set={(currency) => edit({ ...p, currency })}
            />
          )}
        </FormGroup>
        <FormGroup>
          <Type kind="section">Defaults</Type>
          <FieldLabel>Startup tab</FieldLabel>
          <Choices
            values={startup}
            value={d.start}
            set={(start) => apply({ start })}
          />
          <FieldLabel>Today date format</FieldLabel>
          <Choices
            values={["15 Dec 2026", "15/12/2026", "2026-12-15"] as const}
            value={d.date}
            set={(date) => apply({ date })}
          />
          <FieldLabel>New task priority</FieldLabel>
          <Choices
            tones={["sage", "sky", "clay", "accent"]}
            values={priority}
            value={d.priority}
            set={(priority) => apply({ priority })}
          />
          <Pick
            label="Default transaction account"
            list={wallets.filter((w) => !w.archived)}
            empty="First available"
            value={
              wallets.some((w) => w.id === d.account && !w.archived)
                ? d.account
                : ""
            }
            set={(account) => apply({ account })}
          />
        </FormGroup>
        <Button
          quiet
          selected={d.haptics}
          label={"Button haptics · " + (d.haptics ? "On" : "Off")}
          onPress={() => apply({ haptics: !d.haptics })}
        />
        <OptionRow
          icon={Clock3}
          label="Time, week start & accessibility"
          onPress={() => show("Appearance")}
        />
        <OptionRow
          icon={AlarmClock}
          label="Event reminder defaults"
          onPress={() => show("Alert preferences")}
        />
        <SampleDataSettings />
      </>
    );
  if (group === "Privacy")
    return (
      <>
        <AppLockSettings />
        <OptionRow
          icon={Palette}
          label="Balance visibility & appearance"
          onPress={() => show("Appearance")}
        />
        <OptionRow
          icon={BookOpen}
          label="Journal & journal lock"
          onPress={() => show("Journal")}
        />
        <Button quiet label="Android app settings" onPress={system} />
        <Type tone="sub">
          DayOS requests screen capture protection. Notification content is
          managed in Alerts → Settings.
        </Type>
      </>
    );
  if (group === "Storage") {
    const info = usage(sql),
      mb = (bytes: number) => (bytes / 1048576).toFixed(2) + " MiB";
    return (
      <>
        <Type kind="title">{mb(info.total)}</Type>
        <Type>Database · {mb(info.database)}</Type>
        <Type>Attachment content inside database · {mb(info.attachments)}</Type>
        <Type>Recorded local backups · {mb(info.backups)}</Type>
        <Type tone="sub">
          Estimate excludes temporary files and the database write log. Recover
          deleted notes in Notes → Trash.
        </Type>
        <Button label="Backups & exports" onPress={() => show("Backups")} />
        <Type tone="sub">
          Backup reminder frequency is available inside Backups &amp; exports.
        </Type>
        <Button
          quiet
          label="Manage cache in Android"
          onPress={() =>
            Alert.alert(
              "Storage & cache",
              "Choose Clear cache for temporary files only. Clear storage permanently erases all local records, keys and local backups. Verify an external backup first.",
              [
                { text: "Cancel" },
                { text: "Open app settings", onPress: system },
              ],
            )
          }
        />
        <ClearDataSettings />
      </>
    );
  }
  if (group === "Help")
    return (
      <>
        <Type kind="section">Get started</Type>
        <Type>
          Use + to capture a task, note or payment. In Finance, add an account
          before your first transaction. Customize Today in Appearance.
        </Type>
        <Type kind="section">Why is my reminder late?</Type>
        <Type>
          Check Alerts → Settings for permission, quiet hours and disabled
          categories. Reopen after a force-stop. Check Android battery
          restrictions.
        </Type>
        <Type kind="section">How do I move phones?</Type>
        <Type>
          Save an encrypted backup externally. Keep its passphrase separately.
          Restore on the new device and compare your records before erasing the
          original. CSV and JSON are partial exports.
        </Type>
        <Type kind="section">Report a problem</Type>
        <Type>
          Choose a trusted recipient in the share sheet. Add steps to reproduce
          without names, balances, files or credentials.
        </Type>
        <Text selectable style={{ color: colors.ink, fontFamily: "Sans" }}>
          {brand.name} {brand.version} ({brand.android.versionCode}) ·{" "}
          {Platform.OS} {String(Platform.Version)} · database version 10
        </Text>
        <Type tone="sub">
          Long press the summary to copy. No records are included.
        </Type>
        <Button
          quiet
          label="Share diagnostic summary"
          onPress={() =>
            Share.share({
              message:
                brand.name +
                " " +
                brand.version +
                " (" +
                brand.android.versionCode +
                ") · " +
                Platform.OS +
                " " +
                Platform.Version +
                " · database version 10",
            }).catch(() => Alert.alert("Sharing unavailable."))
          }
        />
      </>
    );
  return (
    <>
      <Brand />
      <Type>
        Version {brand.version} · Build {brand.android.versionCode}
      </Type>
      <Type kind="section">What’s new</Type>
      <Type>
        Local profiles, dashboard preferences, editable savings goals and
        notification history controls.
      </Type>
      <Type kind="section">Privacy</Type>
      <Type>
        Records stay on this device unless you export or share them. External
        providers can retain copies. CSV and JSON files are readable without a
        password.
      </Type>
      <Type kind="section">Use of this candidate</Type>
      <Type>
        Use disposable records during testing. Verify amounts independently.
        DayOS records transactions and does not move money.
      </Type>
      <Type kind="section">Open-source licenses</Type>
      <Button
        quiet
        label={expanded ? "Hide libraries" : "View direct libraries"}
        onPress={() => expand(expanded ? "" : "list")}
      />
      {!!expanded &&
        licenses.map((l) => (
          <View key={l.name} style={{ gap: 6 }}>
            <Button
              quiet
              label={l.name + " " + l.version + " · " + l.license}
              onPress={() => expand(expanded === l.name ? "list" : l.name)}
            />
            {expanded === l.name && (
              <Type kind="small">
                {l.notice ||
                  "Declared license · " +
                    l.license +
                    " · " +
                    l.name +
                    " " +
                    l.version}
              </Type>
            )}
          </View>
        ))}
      <Button
        quiet
        label="Share app description"
        onPress={() =>
          Share.share({
            message:
              brand.name +
              " — an offline Android planner for tasks, spending and notes.",
          }).catch(() => Alert.alert("Sharing unavailable."))
        }
      />
    </>
  );
}
