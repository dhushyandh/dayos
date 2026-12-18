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
  LockKeyhole,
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
  Row,
  useColors,
} from "../shared/ui";
import { brand, Brand } from "../shared/Brand";
import { Pick } from "./finance/TransactionForm";
import { BiometricButton } from "../shared/BiometricButton";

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
    [status, report] = useState(""),
    { mode, show, back, key } = useSheet(),
    editing = mode === "Edit profile";
  const activity = summary(sql);
  function change(patch: Partial<typeof draft>) {
    dirtyRef.current = true;
    set((old) => ({ ...old, ...patch }));
    report("");
  }
  async function pick() {
    if (busy) return;
    wait(true);
    try {
      const res = await getDocumentAsync({
        type: ["image/jpeg", "image/png"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled) return;
      const file = new File(res.assets[0]!.uri);
      try {
        if (!file.size || file.size > 512 * 1024) throw Error();
        const { width, height } = await Image.getSize(file.uri);
        if (width * height > 4000000) throw Error();
        const content = await file.base64();
        if (!content.startsWith("/9j/") && !content.startsWith("iVBORw0KGgo"))
          throw Error();
        change({
          image:
            "data:image/" +
            (content.startsWith("/9j/") ? "jpeg" : "png") +
            ";base64," +
            content,
        });
      } finally {
        if (
          file.exists &&
          file.uri.startsWith(Paths.cache.uri.replace(/\/?$/, "/"))
        )
          file.delete();
      }
    } catch {
      report("Use a JPEG or PNG up to 512 KiB and four megapixels.");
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
      <Row>
        <Avatar image={draft.image} name={draft.name} />
        <View style={{ flex: 1 }}>
          <Type kind="title">{draft.name}</Type>
          <Type tone="sub">
            Since {new Date(p.created).toLocaleDateString("en-IN")}
          </Type>
        </View>
      </Row>
      {editing ? (
        <>
          <Button
            quiet
            disabled={busy}
            icon={Camera}
            label={
              busy ? "Opening…" : draft.image ? "Replace photo" : "Choose photo"
            }
            onPress={pick}
          />
          {!!draft.image && (
            <Button
              quiet
              destructive
              label="Remove photo"
              onPress={() => change({ image: "" })}
            />
          )}
          <FormGroup>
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
          {[draft.occupation, draft.bio, draft.email, draft.phone].map(
            (v, i) => (v ? <Type key={i}>{v}</Type> : null),
          )}
          <Button label="Edit profile" onPress={() => show("Edit profile")} />
          <Type kind="section">Your activity</Type>
          <Type>
            {activity.tasks} tasks completed · {activity.notes} notes
          </Type>
          <Type>
            {activity.minutes} min in finished sessions · {activity.logs} habit
            logs · {activity.payments} ledger entries
          </Type>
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
        <Type>
          Keep a verified external backup. There is no PIN or passphrase reset.
        </Type>
        <OptionRow
          icon={LockKeyhole}
          label="PIN & auto-lock"
          onPress={() => show("Security")}
        />
        <BiometricButton
          purpose={p.lock ? "Disable biometric lock" : "Enable biometric lock"}
          onVerified={() => edit({ ...p, lock: !p.lock })}
        />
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
