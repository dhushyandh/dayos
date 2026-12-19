import { avatar, local } from "../core/local";
import { MobileHeader, Label, center, shadow, row } from "../shared/Mobile";
import {
  Settings,
  CloudDownload,
  Palette,
  Bell,
  ShieldCheck,
  Database,
  CircleHelp,
  Info,
  ChevronRight,
  BriefcaseBusiness,
  Target,
  Timer,
  ChartNoAxesColumnIncreasing,
} from "lucide-react-native";
import { Dashboard } from "./Dashboard";
import { noteLabels } from "../core/notes";
import { Upcoming } from "./finance/Plans";
import { money } from "../core/ledger";
import {
  View,
  Pressable,
  AppState,
  Image,
  useWindowDimensions,
} from "react-native";
import { useState, useEffect } from "react";
import { localDay, useSession, useSheet } from "../core/session";
import { Extra } from "./Personalize";
import { useStyle, Button, Page, Row, Type, useColors } from "../shared/ui";

function useClock() {
  const [date, set] = useState(() => new Date());
  useEffect(() => {
    const tick = () => set(new Date()),
      id = setInterval(tick, 30000),
      sub = AppState.addEventListener("change", tick);
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);
  return date;
}
export function Accounts() {
  const hidden = useStyle().balances === "Hidden";
  const { p, wallets: all } = useSession(),
    wallets = all.filter((a) => !a.archived),
    show = useSheet((s) => s.show),
    c = useColors();
  return (
    <>
      {wallets.map((a) => (
        <View
          key={a.id}
          style={{
            borderBottomWidth: 1,
            borderColor: c.line,
            paddingVertical: 12,
            gap: 6,
          }}
        >
          <Type kind="small" tone="sub">
            {a.name} · {a.kind}
          </Type>
          <Type kind="section">
            {hidden ? "••••" : money(p.currency, a.balance)}
          </Type>
        </View>
      ))}
      {!wallets.length && (
        <Button
          label="Add first account"
          quiet
          onPress={() => show("Account")}
        />
      )}
    </>
  );
}
function NoteList({ today }: { today: string }) {
  const {
      c: { sql },
      p,
    } = useSession(),
    color = useColors(),
    show = useSheet((s) => s.show);
  const rows = noteLabels(sql, { day: today, profile: p.id });
  return (
    <View style={{ gap: 8 }}>
      <Row>
        <Type kind="section">Notes</Type>
        <View style={{ flex: 1 }} />
        <Pressable
          accessibilityRole="button"
          style={{ minHeight: 48, justifyContent: "center" }}
          onPress={() => show("Note")}
        >
          <Type tone="accent" kind="button">
            + Note
          </Type>
        </Pressable>
      </Row>
      {!rows.length && <Type tone="sub">No notes yet.</Type>}
      {rows.map((item) => (
        <View
          key={item.id}
          style={{
            paddingVertical: 8,
            borderTopWidth: 1,
            borderColor: color.line,
            gap: 4,
          }}
        >
          <Pressable
            accessibilityRole="button"
            style={{ minHeight: 48, justifyContent: "center" }}
            onPress={() => useSheet.getState().editor("Note", item.id)}
          >
            <Type>{item.body}</Type>
          </Pressable>
        </View>
      ))}
    </View>
  );
}
export function Today({ onMenu }: { onMenu?: () => void } = {}) {
  const date = useClock(),
    today = localDay(date);
  return (
    <Dashboard
      date={date}
      onMenu={onMenu}
      extra={(name) =>
        name === "Notes" ? (
          <NoteList today={today} />
        ) : name === "Payments" ? (
          <Upcoming />
        ) : (
          <Extra name={name} day={today} />
        )
      }
    />
  );
}

const settings = [
  ["General", "General", "Language, currency, date & time", Settings],
  [
    "App updates",
    "App updates",
    "Version, downloads and update history",
    CloudDownload,
  ],
  [
    "Appearance",
    "Appearance & dashboard",
    "Theme, accent, layout & widgets",
    Palette,
  ],
  [
    "Alert preferences",
    "Notifications",
    "Reminders, alerts & quiet hours",
    Bell,
  ],
  [
    "Privacy",
    "Security & privacy",
    "App lock, biometrics & data privacy",
    ShieldCheck,
  ],
  ["Storage", "Data & storage", "Backups, exports & storage usage", Database],
] as const;
const support = [
  ["Help", "Help & support", "Guides, FAQs & troubleshooting", CircleHelp],
  ["About", "About DayOS", "Version, app details & licences", Info],
] as const;
function SettingsList({ items }: { items: typeof settings | typeof support }) {
  const show = useSheet((s) => s.show),
    c = useColors();
  return (
    <View
      style={{
        ...shadow,
        backgroundColor: c.paper,
        borderRadius: 17,
        paddingHorizontal: 14,
      }}
    >
      {items.map(([mode, title, hint, Icon], i) => (
        <Pressable
          accessibilityRole="button"
          key={mode}
          onPress={() => show(mode)}
          style={{
            ...row,
            gap: 13,
            minHeight: 60,
            paddingVertical: 10,
            borderTopWidth: i ? 1 : 0,
            borderColor: c.line,
          }}
        >
          <Icon
            size={23}
            strokeWidth={1.7}
            color={mode === "Alert preferences" ? c.accent : c.ink}
          />
          <View style={{ flex: 1, gap: 2 }}>
            <Label font="Serif" size={18}>
              {title}
            </Label>
            <Label size={13} color={c.sub}>
              {hint}
            </Label>
          </View>
          <ChevronRight size={18} color={c.sub} />
        </Pressable>
      ))}
    </View>
  );
}
export function More({ onMenu }: { onMenu?: () => void } = {}) {
  const {
      p,
      c: { sql },
    } = useSession(),
    show = useSheet((s) => s.show),
    c = useColors(),
    photo = avatar(sql),
    occupation = local(sql).occupation;
  const [width, setWidth] = useState(360),
    { fontScale } = useWindowDimensions(),
    small = width < 328 * fontScale;
  return (
    <Page tabs mobile>
      <MobileHeader onMenu={onMenu} />
      <View
        style={{
          paddingHorizontal: 4,
          minHeight: 118,
          justifyContent: "center",
          gap: 5,
          paddingVertical: 7,
        }}
      >
        <Image
          accessible={false}
          source={require("../../assets/morning.webp")}
          resizeMode="stretch"
          style={{
            position: "absolute",
            width: "53%",
            height: 96,
            right: 0,
            bottom: 0,
            opacity: c.night ? 0.55 : 0.9,
          }}
        />
        <Label
          font="Bold"
          size={13}
          color={c.accent}
          style={{ letterSpacing: 1 }}
        >
          MORE
        </Label>
        <Label size={32} font="Serif" style={{ width: "68%" }}>
          {p.name}
        </Label>
        <Label size={14} color={c.sub} style={{ width: "58%" }}>
          Your space to manage the app, your data and your preferences.
        </Label>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="View & edit profile"
        onPress={() => show("Profile")}
        style={{
          ...row,
          backgroundColor: "#493126",
          borderRadius: 18,
          padding: 15,
          gap: 13,
          overflow: "hidden",
        }}
      >
        <Image
          accessible={false}
          source={require("../../assets/espresso.webp")}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            opacity: 0.6,
          }}
        />
        <Image
          resizeMethod="resize"
          source={photo ? { uri: photo } : require("../../assets/hills.webp")}
          style={{
            width: 66,
            height: 66,
            borderRadius: 33,
            borderWidth: 2,
            borderColor: "#fff7ed",
          }}
        />
        <View style={{ flex: 1, gap: 3 }}>
          <Label color="#fff7ed" size={24} font="Serif">
            {p.name}
          </Label>
          <Label color="#fff4e7" size={13}>
            {occupation || "View and edit your profile"}
          </Label>
        </View>
        <ChevronRight size={20} color="#fff7ed" />
      </Pressable>
      <Label font="Serif" size={23} style={{ marginTop: 6 }}>
        Work &amp; routines
      </Label>
      <View
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        {(
          [
            ["Workspace", BriefcaseBusiness, c.accent, "#F7E7D4"],
            ["Habits", Target, c.sage, "#ECEEDB"],
            ["Focus", Timer, c.lavender, "#F3E7ED"],
            ["Insights", ChartNoAxesColumnIncreasing, c.sky, "#E3ECED"],
          ] as const
        ).map(([mode, Icon, tint, bg]) => (
          <Pressable
            key={mode}
            accessibilityRole="button"
            onPress={() => show(mode)}
            style={{
              ...shadow,
              ...center,
              backgroundColor: c.night ? tint + "22" : bg,
              borderRadius: 16,
              flexGrow: 1,
              flexBasis: small ? "45%" : "20%",
              gap: 7,
              paddingVertical: 14,
            }}
          >
            <Icon color={tint} size={28} strokeWidth={1.8} />
            <Label size={13}>{mode}</Label>
          </Pressable>
        ))}
      </View>
      <Label font="Serif" size={23} style={{ marginTop: 6 }}>
        App settings
      </Label>
      <SettingsList items={settings} />
      <Label font="Serif" size={23} style={{ marginTop: 6 }}>
        Support &amp; about
      </Label>
      <SettingsList items={support} />
    </Page>
  );
}
