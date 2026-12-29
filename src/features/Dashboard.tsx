import { Lake, frost } from "../shared/Lake";
import { useClock } from "../shared/useClock";
import { Label, row, shadow, center } from "../shared/Mobile";
import { useEffect, useState, type ReactNode } from "react";
import {
  View,
  Image,
  Pressable,
  ScrollView,
  Alert,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import {
  Menu,
  Search,
  Bell,
  Eye,
  EyeOff,
  ArrowUpRight,
  ArrowDownRight,
  Plus,
  Coins,
  ChartNoAxesColumnIncreasing,
  ArrowRightLeft,
  Receipt,
  Wallet,
  AlarmClock,
  Calendar,
  CalendarDays,
  SquareCheck,
  Target,
  ChevronRight,
  Layers,
  Timer,
  Check,
  Laptop,
  BookOpen,
  Footprints,
  Droplet,
  Heart,
  Sun,
  Leaf,
  Play,
  Pause,
  type LucideIcon,
} from "lucide-react-native";
import { useColors, useStyle, Button } from "../shared/ui";
import { Mark } from "../shared/Brand";
import { useSession, useSheet, localDay } from "../core/session";
import {
  appearance,
  backupDue,
  clockText,
  customize,
  type Widget,
} from "../core/appearance";
import { avatar, local, unread } from "../core/local";
import { report, money, message } from "../core/ledger";
import { goals, plus } from "../core/planning";
import {
  homeWidgets,
  checklist,
  schedule,
  routines,
  reminders,
} from "../core/dashboard";
import { complete } from "../core/tasks";
import { logHabit } from "../core/habits";
import {
  active,
  control,
  display,
  duration,
  elapsed,
  preferences,
  startFocus,
} from "../core/focus";

function Bar({ value, color }: { value: number; color: string }) {
  const c = useColors();
  return (
    <View style={{ height: 8, backgroundColor: c.muted, borderRadius: 8 }}>
      <View
        style={{
          height: 8,
          width: `${value}%`,
          borderRadius: 8,
          backgroundColor: color,
        }}
      />
    </View>
  );
}
function useActions() {
  const {
    c: { sql },
    refresh,
  } = useSession();
  function run(f: () => void) {
    try {
      f();
      refresh();
    } catch (e) {
      Alert.alert("Today", message(e));
    }
  }
  return { sql, run };
}
export function Header({
  planner = false,
  date,
  onMenu,
  wide,
}: {
  planner?: boolean;
  date: Date;
  onMenu?: () => void;
  wide: boolean;
}) {
  const {
      c: { sql },
    } = useSession(),
    c = useColors(),
    show = useSheet((s) => s.show),
    photo = avatar(sql),
    count = unread(sql),
    format = local(sql).date,
    day = localDay(date);
  const label =
    format === "2026-12-15"
      ? day
      : format === "15/12/2026"
        ? day.split("-").reverse().join("/")
        : date
            .toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })
            .toUpperCase();
  const hit = { ...center, width: 44, minHeight: 44 };
  return (
    <View>
      <View style={[row, { ...frost(c.night), paddingHorizontal: 6 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Explore DayOS"
          style={hit}
          onPress={onMenu ?? (() => show("Explore"))}
        >
          {planner ? <Menu color={c.ink} size={21} /> : <Mark size={30} />}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Customize DayOS"
          style={{ ...row, flex: 1, gap: 5, minHeight: 48 }}
          onPress={() => show("Appearance")}
        >
          <Label
            font="Serif"
            lines={1}
            size={wide ? 28 : 24}
            style={{ flexShrink: 1 }}
          >
            DayOS
          </Label>
        </Pressable>
        <Pressable
          accessibilityLabel="Search"
          accessibilityRole="button"
          style={hit}
          onPress={() => show("Search")}
        >
          <Search size={22} color={c.ink} />
        </Pressable>
        <Pressable
          accessibilityLabel={count ? "Alerts · " + count : "Alerts"}
          accessibilityRole="button"
          style={hit}
          onPress={() => show("Alerts")}
        >
          <Bell size={22} color={c.ink} />
          {!!count && (
            <View
              style={{
                position: "absolute",
                top: 2,
                right: 1,
                minWidth: 18,
                minHeight: 18,
                borderRadius: 10,
                ...center,
                backgroundColor: c.accent,
              }}
            >
              <Label size={11} color={c.paper}>
                {count > 99 ? "99+" : count}
              </Label>
            </View>
          )}
        </Pressable>
        <Pressable
          accessibilityLabel="Profile"
          accessibilityRole="button"
          style={hit}
          onPress={() => show("Profile")}
        >
          <Image
            resizeMethod="resize"
            source={photo ? { uri: photo } : require("../../assets/hills.webp")}
            style={{ width: 33, height: 33, borderRadius: 18 }}
          />
        </Pressable>
      </View>
      <View
        style={{
          minHeight: planner ? 77 : 104,
          paddingHorizontal: 6,
          justifyContent: "center",
          gap: 5,
          paddingVertical: 12,
        }}
      >
        {planner ? (
          <>
            <Image
              accessible={false}
              resizeMode="stretch"
              source={require("../../assets/morning.webp")}
              style={{
                position: "absolute",
                width: "45%",
                height: "88%",
                right: 0,
                bottom: 0,
                opacity: c.night ? 0.48 : 0.8,
              }}
            />
            <Label font="Serif" size={32}>
              Planner
            </Label>
            <Label style={{ width: "65%" }} size={14} color={c.sub}>
              Plan your tasks, events and time.
            </Label>
          </>
        ) : (
          <>
            <Label font="Bold" size={wide ? 36 : 30}>
              Today
            </Label>
            <Label font="Bold" size={13}>
              {label}
            </Label>
          </>
        )}
      </View>
    </View>
  );
}
export function TabsRow({
  choices,
  current,
  choose,
}: {
  choices: readonly string[];
  current: string;
  choose: (s: string) => void;
}) {
  const c = useColors(),
    { fontScale } = useWindowDimensions(),
    [width, set] = useState(360);
  const small = width < 315 * fontScale;
  const symbols: Record<string, LucideIcon> = {
    Agenda: CalendarDays,
    Calendar,
    Tasks: SquareCheck,
    Projects: Layers,
  };

  return (
    <View
      onLayout={(e) => set(e.nativeEvent.layout.width)}
      style={{ ...row, flexWrap: "wrap", gap: 6 }}
    >
      {choices.map((x) => {
        const Symbol = symbols[x];
        return (
          <Pressable
            accessibilityRole="tab"
            key={x}
            accessibilityState={{ selected: x === current }}
            onPress={() => choose(x)}
            style={{
              ...shadow,
              ...center,
              flexGrow: 1,
              flexBasis: small ? "44%" : "auto",
              flexDirection: "row",
              gap: 4,
              minHeight: 44,
              paddingHorizontal: 5,
              backgroundColor: x === current ? "#193458" : c.paper,
              borderRadius: 23,
            }}
          >
            {Symbol && (width >= 375 * fontScale || small) && (
              <Symbol size={15} color={x === current ? "#FFFFFF" : c.ink} />
            )}
            <Label
              font="Bold"
              color={x === current ? "#FFFFFF" : c.ink}
              size={width > 370 ? 14 : 12}
              style={{ flexShrink: 1, textAlign: "center" }}
            >
              {x}
            </Label>
          </Pressable>
        );
      })}
    </View>
  );
}
export function Balance({
  day,
  finance = false,
  accounts,
}: {
  day: string;
  finance?: boolean;
  accounts?: () => void;
}) {
  const { p, wallets } = useSession(),
    { sql, run } = useActions(),
    show = useSheet((s) => s.show),
    hidden = useStyle().balances === "Hidden",
    list = wallets.filter((a) => !a.archived),
    total = list.reduce((v, a) => v + a.balance, 0n),
    { income, spent, net, budgets } = report(sql, day.slice(0, 7)),
    budget = budgets.find((b) => !b.category),
    cream = "#fff9ef",
    Icon = hidden ? EyeOff : Eye;
  const fmt = (n: bigint) => (hidden ? "••••" : money(p.currency, n));
  const month = finance
    ? " (" +
      new Date(day + "T12:00:00").toLocaleDateString("en-IN", {
        month: "short",
      }) +
      ")"
    : "";
  const metrics = [
    ["Income" + month, income, ArrowUpRight, "#bccd94"],
    ["Expenses" + month, spent, ArrowDownRight, "#ffab85"],
    ["This Month", net, ChartNoAxesColumnIncreasing, "#ffdaac"],
  ] as const;
  const { fontScale } = useWindowDimensions(),
    [width, set] = useState(350),
    vertical =
      width < 315 * fontScale ||
      metrics.some(
        ([, v]) => fmt(v).replace(/\.00$/, "").length > (finance ? 14 : 10),
      );
  return (
    <View
      onLayout={(e) => set(e.nativeEvent.layout.width)}
      style={{
        backgroundColor: "#102344",
        borderColor: "#FFFFFF70",
        borderWidth: 1,
        borderRadius: 23,
        paddingHorizontal: 16,
        paddingVertical: 12,
        overflow: "hidden",
      }}
    >
      <Image
        accessible={false}
        source={require("../../assets/lake-1.webp")}
        blurRadius={5}
        resizeMode="stretch"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          opacity: 0.36,
        }}
      />
      {finance && (
        <View
          style={{ position: "absolute", right: 14, top: 4, opacity: 0.42 }}
        >
          <Svg width={98} height={78} viewBox="0 0 50 44">
            <Path
              fill="#e9bb7a"
              d="M1 43Q24 34 36 8Q25 35 1 44M12 38Q1 31 7 24Q14 28 12 38M15 34Q22 27 37 34Q23 40 15 34M20 28Q11 21 16 12Q22 17 20 28M24 24Q32 15 44 22Q34 28 24 24M28 17Q22 8 27 2Q32 10 28 17M32 15Q34 4 47 3Q43 14 32 15"
            />
          </Svg>
        </View>
      )}
      <View
        style={{ ...row, justifyContent: "space-between", flexWrap: "wrap" }}
      >
        <Pressable
          accessibilityLabel={hidden ? "Show balances" : "Hide balances"}
          accessibilityRole="button"
          onPress={() =>
            run(() =>
              customize(sql, {
                ...appearance(sql),
                balances: hidden ? "Visible" : "Hidden",
              }),
            )
          }
          style={{ ...row, gap: 8, minHeight: 34 }}
        >
          {!finance && <Coins color="#f8d59d" size={17} />}
          <Label size={14} color={cream}>
            Total Balance
          </Label>
          <Icon color={cream} size={17} />
        </Pressable>
        {!finance && (
          <Pressable
            accessibilityRole="button"
            onPress={() => show("Accounts")}
            style={{
              ...row,
              paddingHorizontal: 9,
              minHeight: 30,
              borderWidth: 1,
              borderColor: "#ffffff55",
              backgroundColor: "#ffffff14",
              borderRadius: 18,
            }}
          >
            <Label size={12} color={cream}>
              {list.length} {list.length === 1 ? "Account" : "Accounts"}
            </Label>
            <ChevronRight color={cream} size={13} />
          </Pressable>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={accounts ?? (() => show("Accounts"))}
        style={{ minHeight: 41, justifyContent: "center" }}
      >
        <Label font="Serif" size={finance ? 35 : 32} lines={1} color={cream}>
          {fmt(total)}
        </Label>
      </Pressable>
      <View
        style={{
          flexDirection: vertical ? "column" : "row",
          borderTopWidth: 1,
          borderColor: "#ffffff42",
          marginTop: 5,
          paddingTop: 10,
          gap: 6,
        }}
      >
        {metrics
          .slice(0, finance ? 2 : 3)
          .map(([title, value, Arrow, tint], i) => (
            <View
              key={i}
              style={{
                flex: vertical ? undefined : 1,
                flexDirection:
                  vertical && width > 275 * fontScale ? "row" : "column",
                justifyContent: "space-between",
                borderLeftWidth: !vertical && i ? 1 : 0,
                borderColor: "#ffffff55",
                paddingLeft: !vertical && i ? 8 : 0,
                gap: 3,
              }}
            >
              <View style={{ ...row, gap: 4 }}>
                <Arrow size={16} color={tint} />
                <Label color={cream} size={finance ? 13 : 11}>
                  {title}
                </Label>
              </View>
              <Label
                size={finance ? 19 : 15}
                lines={1}
                style={{ flexShrink: 1 }}
                font="Bold"
                color={
                  i === 2 && !hidden
                    ? value >= 0
                      ? "#c6dc98"
                      : "#ffab85"
                    : cream
                }
              >
                {i === 2 && !hidden && value > 0n ? "+" : ""}
                {fmt(value).replace(/\.00$/, "")}
              </Label>
            </View>
          ))}
      </View>
      {budget && !hidden && (
        <View style={{ marginTop: 12, gap: 7 }}>
          <Label color={cream} font="Bold" size={13}>
            Monthly budget · {String(budget.percent)}% used ·{" "}
            {budget.remaining < 0n
              ? fmt(-budget.remaining) + " over"
              : fmt(budget.remaining) + " left"}
          </Label>
          <View
            style={{ backgroundColor: "#FFFFFF35", borderRadius: 4, height: 5 }}
          >
            <View
              style={{
                backgroundColor:
                  budget.percent >= 100n
                    ? "#FF957B"
                    : budget.percent >= 80n
                      ? "#FFDA95"
                      : "#B3DEF8",
                borderRadius: 4,
                height: 5,
                width: `${budget.width}%`,
              }}
            />
          </View>
        </View>
      )}
    </View>
  );
}
export function Actions({ finance = false }: { finance?: boolean }) {
  const c = useColors(),
    show = useSheet((s) => s.show),
    { fontScale } = useWindowDimensions(),
    [width, set] = useState(350);
  const actions = finance
    ? ([
        ["Add Expense", Plus, c.accent, "Expense"],
        ["Add Income", Plus, c.sage, "Income"],
        ["Transfer", ArrowRightLeft, c.clay, "Transfer"],
        ["Receipt", Receipt, c.sub, "Receipt"],
      ] as const)
    : ([
        ["Expense", Wallet, c.accent, "Expense"],
        ["Task", SquareCheck, c.sage, "Task"],
        ["Alarm", AlarmClock, c.lavender, "Alarm"],
        ["Journal", BookOpen, c.sky, "Journal"],
      ] as const);
  return (
    <View
      onLayout={(e) => set(e.nativeEvent.layout.width)}
      style={{ flexDirection: "row", gap: 7, flexWrap: "wrap" }}
    >
      {actions.map(([title, Icon, color, mode]) => (
        <Pressable
          accessibilityRole="button"
          key={title}
          onPress={() => show(mode)}
          style={({ pressed }) => ({
            opacity: pressed ? 0.67 : 1,

            ...center,
            flexGrow: 1,
            flexBasis:
              width < (finance ? 331 : 285) * fontScale ? "44%" : "20%",

            borderRadius: 15,
            paddingVertical: 4,
            gap: 6,
          })}
        >
          <View
            style={{
              ...center,
              width: 48,
              height: 48,
              backgroundColor: color + "1d",
              borderRadius: 24,
            }}
          >
            <Icon color={color} size={22} />
          </View>
          <Label
            font="Bold"
            size={finance ? 12 : 13}
            style={{ textAlign: "center" }}
          >
            {title}
          </Label>
        </Pressable>
      ))}
    </View>
  );
}
function FocusClock() {
  const c = useColors(),
    { sql, run } = useActions(),
    session = active(sql),
    settings = preferences(sql),
    running = session?.running != null;
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  const time = session ? elapsed(session, now) : 0,
    Icon = running ? Pause : Play;
  return (
    <View style={{ ...row, justifyContent: "space-between", gap: 4 }}>
      <View
        style={{ position: "absolute", bottom: -10, left: -7, opacity: 0.3 }}
      >
        <Svg width={45} height={52} viewBox="0 0 45 52">
          <Path
            fill={c.sage}
            d="M1 52L30 12L4 52ZM10 41Q-2 32 4 20Q13 29 10 41M15 34Q22 21 41 26Q30 36 15 34M24 21Q24 7 40 1Q38 15 24 21M7 45Q17 35 31 43Q20 51 7 45"
          />
        </Svg>
      </View>
      <View style={{ ...center, flex: 1, paddingLeft: 14 }}>
        <Label font="Serif" size={25} lines={1}>
          {display(
            session
              ? session.duration
                ? session.duration - time
                : time
              : duration("Pomodoro", settings),
          )}
        </Label>
        <Label color={c.sub} size={11}>
          {session?.mode ?? "Focus Session"}
        </Label>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          running ? "Pause focus" : session ? "Resume focus" : "Start focus"
        }
        style={{
          ...center,
          width: 40,
          height: 40,
          borderRadius: 21,
          backgroundColor: c.clay,
        }}
        onPress={() =>
          run(() =>
            session
              ? control(sql, session.id, running ? "Pause" : "Resume")
              : startFocus(
                  sql,
                  {
                    mode: "Pomodoro",
                    category: "Work",
                    task: null,
                    project: null,
                    alerts: settings.alerts,
                  },
                  settings,
                ),
          )
        }
      >
        <Icon size={17} color={c.paper} fill={c.paper} />
      </Pressable>
    </View>
  );
}
export function Tile({
  name,
  day,
  wide = true,
  planner = false,
  viewAll,
}: {
  planner?: boolean;
  viewAll?: () => void;
  name: Widget;
  day: string;
  wide?: boolean;
}) {
  const now = useClock(name === "Reminders" ? 30000 : 0);
  const c = useColors(),
    style = useStyle(),
    { sql, run } = useActions(),
    { p } = useSession(),
    { show, editor } = useSheet(),
    size = wide ? 15 : 14,
    small = wide ? 13 : 12;
  const [limit, setLimit] = useState(6);
  function more(total: number, noun: string) {
    return total > limit
      ? empty("Show more " + noun + " · " + (total - limit) + " left", () =>
          setLimit((n) => n + 12),
        )
      : limit > 6
        ? empty("Show fewer " + noun, () => setLimit(6))
        : null;
  }
  function heading(
    Icon: LucideIcon,
    title: string,
    open: () => void,
    stat?: string,
  ) {
    return (
      <Pressable
        accessibilityRole="button"
        hitSlop={5}
        onPress={viewAll ?? open}
        style={{
          ...row,
          gap: wide ? 8 : 4,
          minHeight: 31,
          borderBottomWidth: 1,
          borderColor: c.line,
          paddingBottom: 5,
          flexWrap: "wrap",
        }}
      >
        <Icon size={wide ? 19 : 16} color={c.accent} />
        <Label size={wide ? 19 : 16} font="Serif" style={{ flexGrow: 1 }}>
          {title}
        </Label>
        {stat ? (
          <Label color={stat === "View All" ? c.accent : c.sub} size={small}>
            {stat}
          </Label>
        ) : (
          <ChevronRight size={15} color={c.sub} />
        )}
      </Pressable>
    );
  }
  function empty(title: string, action: () => void) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={action}
        style={{ minHeight: 44, justifyContent: "center" }}
      >
        <Label color={c.accent}>{title}</Label>
      </Pressable>
    );
  }
  if (name === "Agenda") {
    const events = schedule(sql, day);
    return (
      <>
        {heading(
          Calendar,
          "Today’s Agenda",
          () => show("Schedule"),
          "View All",
        )}
        {!events.length &&
          empty("+ Schedule an event", () =>
            editor("Event", undefined, undefined, day),
          )}
        {events.slice(0, limit).map((e, i) => (
          <Pressable
            key={e.kind + e.id}
            accessibilityRole="button"
            onPress={() =>
              editor(e.kind === "Event" ? "Event" : "Freelance", e.id)
            }
            style={{ flexDirection: "row", gap: 7, minHeight: wide ? 50 : 44 }}
          >
            <View style={{ alignItems: "center", paddingTop: 5, width: 10 }}>
              <View
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 5,
                  backgroundColor: [c.clay, c.lavender, "#D8A36A"][i % 3],
                }}
              />
              {i < Math.min(limit, events.length) - 1 && (
                <View
                  style={{
                    width: 1.5,
                    flex: 1,
                    backgroundColor: c.line,
                    marginTop: 3,
                    marginBottom: -9,
                  }}
                />
              )}
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Label size={small} color={c.accent}>
                {clockText(e.time, style.clock).toUpperCase() || "All day"}
              </Label>
              <Label font="Bold" size={size} lines={2}>
                {e.title}
              </Label>
              {!!e.detail && (
                <Label size={small} color={c.sub} lines={1}>
                  {e.detail
                    .split(" · ")
                    .filter((part) => !e.title.includes(part))
                    .join(" · ")}
                </Label>
              )}
            </View>
            <ChevronRight
              color={c.sub}
              size={17}
              style={{ alignSelf: "center" }}
            />
          </Pressable>
        ))}
        {more(events.length, "events")}
        {!!events.length &&
          empty("+ Schedule an event", () =>
            editor("Event", undefined, undefined, day),
          )}
      </>
    );
  }
  if (name === "Tasks") {
    const { rows, done, late } = checklist(sql, day);
    return (
      <>
        {heading(
          SquareCheck,
          planner
            ? "Tasks for " +
                (day === localDay(new Date())
                  ? "Today"
                  : new Date(day + "T12:00:00").toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    }))
            : "Tasks",
          () => show("Today’s tasks"),
          planner ? "View All" : done + " of " + rows.length + " done",
        )}
        {!planner && (
          <Bar
            value={rows.length ? (100 * done) / rows.length : 0}
            color={c.clay}
          />
        )}
        {!planner && (
          <Pressable
            accessibilityRole="button"
            style={{ minHeight: 44, justifyContent: "center" }}
            onPress={() => show("Weekly review")}
          >
            <Label size={small} color={c.accent}>
              {late
                ? late + " overdue · Review tasks ›"
                : "Plan the week · Review tasks ›"}
            </Label>
          </Pressable>
        )}
        {!planner && (late > 0 || done < rows.length) && (
          <Pressable
            accessibilityRole="button"
            style={{ minHeight: 44, justifyContent: "center" }}
            onPress={() => editor("Weekly review", "wrap")}
          >
            <Label size={small} font="Bold" color={c.accent}>
              Wrap up today · {late + rows.length - done} unfinished ›
            </Label>
          </Pressable>
        )}
        {!rows.length &&
          (planner ? (
            <Label color={c.sub}>No tasks due.</Label>
          ) : (
            empty("+ Add a task", () =>
              editor("Task", undefined, undefined, day),
            )
          ))}
        <View>
          {rows.slice(0, planner ? 5 : limit).map((t, i) => (
            <View key={t.id} style={row}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: !!t.done }}
                accessibilityLabel={t.title}
                onPress={() =>
                  run(() =>
                    complete(sql, [t.id], !t.done, localDay(new Date())),
                  )
                }
                style={{
                  ...center,
                  width: 44,
                  minHeight: 44,
                  paddingVertical: 4,
                  borderColor: c.line,
                  borderTopWidth: i ? 1 : 0,
                }}
              >
                <View
                  style={{
                    ...center,
                    width: 18,
                    height: 18,
                    borderRadius: 9,
                    borderWidth: 1.5,
                    borderColor: t.done ? c.clay : c.sub,
                    backgroundColor: t.done ? c.clay : "transparent",
                  }}
                >
                  {!!t.done && (
                    <Check size={13} color={c.paper} strokeWidth={3} />
                  )}
                </View>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={"Open " + t.title}
                onPress={() => editor("Task details", t.id)}
                style={{
                  flex: 1,
                  minHeight: 44,
                  justifyContent: "center",
                  borderColor: c.line,
                  borderTopWidth: i ? 1 : 0,
                }}
              >
                <Label
                  lines={2}
                  style={{
                    textDecorationLine: t.done ? "line-through" : "none",
                  }}
                  color={t.done ? c.sub : c.ink}
                  size={size}
                >
                  {t.title}
                </Label>
              </Pressable>
              <Pressable
                style={{ ...center, minWidth: 42, minHeight: 44 }}
                accessibilityRole="button"
                accessibilityLabel={"Edit " + t.title}
                onPress={() => editor("Task", t.id)}
              >
                {planner || t.priority !== "Normal" ? (
                  <Label
                    color={c.accent}
                    style={{
                      padding: 5,
                      borderRadius: 9,
                      backgroundColor: c.clay + "18",
                    }}
                  >
                    {t.priority === "Normal" ? "Medium" : t.priority}
                  </Label>
                ) : (
                  <ChevronRight color={c.sub} size={16} />
                )}
              </Pressable>
            </View>
          ))}
        </View>
        {!planner && more(rows.length, "tasks")}
        {!planner &&
          !!rows.length &&
          empty("+ Add a task", () =>
            editor("Task", undefined, undefined, day),
          )}
        {planner &&
          rows.length > 5 &&
          empty(
            "View all " + rows.length + " tasks ›",
            viewAll ?? (() => show("Today’s tasks")),
          )}
      </>
    );
  }
  if (name === "Savings") {
    const targets = goals(sql, day),
      goal = targets.find((g) => !g.archived && g.remaining > 0n) ?? targets[0],
      hidden = style.balances === "Hidden",
      fmt = (n: number) => money(p.currency, n).replace(/\.00$/, "");
    return (
      <>
        {heading(
          Target,
          "Savings Goals",
          () => show("Savings goals"),
          "View All",
        )}
        {goal ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={"Manage savings for " + goal.name}
            onPress={() => editor("Goal details", goal.id)}
            style={{ ...row, gap: 8, minHeight: 56 }}
          >
            {wide && (
              <View
                style={{
                  ...center,
                  width: 44,
                  height: 44,
                  backgroundColor: c.lavender + "1c",
                  borderRadius: 12,
                }}
              >
                {/laptop|computer/i.test(goal.name) ? (
                  <Laptop size={27} color={c.lavender} />
                ) : (
                  <Target size={25} color={c.lavender} />
                )}
              </View>
            )}
            <View style={{ flex: 1, gap: 5 }}>
              <View style={row}>
                <Label style={{ flex: 1 }} font="Bold" size={size} lines={2}>
                  {goal.name}
                </Label>
                {!hidden && (
                  <Label font="Bold" size={size}>
                    {String(goal.percent)}%
                  </Label>
                )}
              </View>
              <Label color={c.sub} size={small}>
                {hidden ? "••••" : fmt(goal.total) + " of " + fmt(goal.target)}
              </Label>
              {!hidden && <Bar value={goal.width} color={c.lavender} />}
            </View>
          </Pressable>
        ) : (
          empty("+ Set a goal", () => show("New goal"))
        )}
        {targets
          .filter((g) => g.id !== goal?.id && !g.archived)
          .slice(0, limit - 1)
          .map((g) => (
            <Pressable
              key={g.id}
              accessibilityRole="button"
              onPress={() => editor("Goal details", g.id)}
              style={{ ...row, minHeight: 44 }}
            >
              <Label style={{ flex: 1 }} lines={2}>
                {g.name}
              </Label>
              {!hidden && <Label color={c.sub}>{g.percent}%</Label>}
              <ChevronRight color={c.sub} size={16} />
            </Pressable>
          ))}
        {more(
          targets.filter((g) => !g.archived || g.id === goal?.id).length,
          "goals",
        )}
      </>
    );
  }
  if (name === "Habits") {
    const clockStyle = style.clock;
    const { rows, done } = routines(sql, day);
    return (
      <>
        {heading(
          Layers,
          "Daily Habits",
          () => show("Habits"),
          done + " of " + rows.length + " done",
        )}
        {!rows.length && empty("+ Add a habit", () => show("Habit"))}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {rows.slice(0, limit).map(({ habit: h, amount, target, done }, i) => {
            const Icon = {
                Book: BookOpen,
                Sun,
                Heart,
                Water: Droplet,
                Walk: Footprints,
                Leaf,
              }[h.icon],
              color = [c.sage, c.lavender, c.accent][i] ?? c.sage;
            return (
              <View
                key={h.id}
                style={{
                  ...row,
                  flexGrow: 1,
                  flexBasis: 138,
                  gap: 2,
                  minHeight: 48,
                  paddingLeft: 9,
                  borderRadius: 12,
                  backgroundColor: color + "17",
                }}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={"Open " + h.name}
                  onPress={() => editor("Habits", h.id, undefined, day)}
                  style={{ ...row, gap: 6, minHeight: 48, flex: 1 }}
                >
                  <Icon size={17} color={color} />
                  <View style={{ flex: 1 }}>
                    <Label lines={2} size={13} font="Bold">
                      {h.name}
                    </Label>
                    {h.reminder && !done && (
                      <Label color={c.sub}>
                        {clockText(h.reminder, clockStyle)}
                      </Label>
                    )}
                    {target > 1 && (
                      <Label color={c.sub}>
                        {amount} / {target}
                      </Label>
                    )}
                  </View>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    (done ? "Undo " : "Log ") +
                    h.name +
                    ", " +
                    amount +
                    " of " +
                    target
                  }
                  onPress={() =>
                    run(() =>
                      logHabit(
                        sql,
                        h.id,
                        day,
                        localDay(new Date()),
                        done ? "undo" : "add",
                      ),
                    )
                  }
                  style={{ ...center, width: 44, minHeight: 48 }}
                >
                  <View
                    style={{
                      ...center,
                      width: 16,
                      height: 16,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: done ? c.sage : c.sub,
                      backgroundColor: done ? c.sage : "transparent",
                    }}
                  >
                    {done ? (
                      <Check size={12} color={c.paper} />
                    ) : (
                      <Plus size={12} color={color} />
                    )}
                  </View>
                </Pressable>
              </View>
            );
          })}
        </View>
        {more(rows.length, "habits")}
        {!!rows.length && empty("+ Add a habit", () => show("Habit"))}
      </>
    );
  }
  if (name === "Focus")
    return (
      <>
        {heading(Timer, "Focus", () => show("Focus"))}
        <FocusClock />
      </>
    );
  const jobs = reminders(sql, now, limit + 1);
  return (
    <>
      {heading(Bell, "Reminders", () => show("Alerts"), "View All")}
      {!jobs.length && empty("No upcoming alerts", () => show("Alerts"))}
      {jobs.slice(0, limit).map((j) => {
        const d = new Date(j.fire),
          key = localDay(d);
        return (
          <Pressable
            key={j.id}
            accessibilityRole="button"
            style={{ ...row, gap: 9, minHeight: 42 }}
            onPress={() => editor("Notice", j.id)}
          >
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: c.clay,
              }}
            />
            <Label style={{ flex: 1 }} size={size} lines={2}>
              {j.title}
            </Label>
            <Label
              size={small}
              color={c.accent}
              style={{
                backgroundColor: c.clay + "15",
                padding: 3,
                borderRadius: 6,
              }}
            >
              {key === day
                ? clockText(d.toTimeString().slice(0, 5), style.clock)
                : key === plus(day, 1)
                  ? "Tomorrow"
                  : d.toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    })}
            </Label>
          </Pressable>
        );
      })}
      {jobs.length > limit
        ? empty("Show more reminders", () => setLimit((n) => n + 12))
        : limit > 6 && empty("Show fewer reminders", () => setLimit(6))}
    </>
  );
}
export function Dashboard({
  date,
  onMenu,
  extra,
}: {
  date: Date;
  onMenu?: () => void;
  extra: (name: Widget) => ReactNode;
}) {
  const c = useColors(),
    style = useStyle(),
    {
      p,
      c: { sql },
    } = useSession(),
    day = localDay(date),
    dims = useWindowDimensions(),
    [width, setWidth] = useState(dims.width),
    stack = width < 680 || dims.fontScale > 1.2,
    wide = width >= 330,
    gap = style.density === "Compact" ? 7 : wide ? 12 : 9;
  const groups: Widget[][] = [];
  for (const w of homeWidgets(sql, style, p.modules)) {
    const group = groups.at(-1);
    if (["Notes", "Payments", "Review", "Deadlines", "Balances"].includes(w)) {
      groups.push([w], []);
    } else if (group) group.push(w);
    else groups.push([w]);
  }
  const banner = groups[0]?.[0] === "Balances";
  if (banner) groups.shift();
  const tile = {
    ...shadow,
    ...frost(c.night),
    padding: wide ? 14 : 12,
    gap: wide ? 9 : 8,
  };
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ flex: 1, backgroundColor: c.bg }}
    >
      <Lake night={c.night} soft />
      <ScrollView
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        contentContainerStyle={{
          paddingHorizontal: wide ? 18 : 12,
          paddingTop: 5,
          paddingBottom: 24,
          maxWidth: 800,
          width: "100%",
          alignSelf: "center",
        }}
      >
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 620,
            overflow: "hidden",
          }}
        >
          <Lake night={c.night} />
          <View
            style={{
              position: "absolute",
              top: 278,
              bottom: 0,
              left: 0,
              right: 0,
              overflow: "hidden",
            }}
          >
            <View
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 0,
                height: 620,
              }}
            >
              <Lake night={c.night} soft vivid />
            </View>
          </View>
        </View>
        <View style={{ minHeight: 285 }}>
          <Header date={date} onMenu={onMenu} wide={wide} />
        </View>
        <View style={{ gap }}>
          <View style={{ ...tile, marginTop: -16 }}>
            <Actions />
          </View>
          {banner && <Balance day={day} />}
          {groups.map((group) => {
            const first = group[0];
            if (!first) return null;
            if (first === "Balances") return <Balance key={first} day={day} />;
            if (first === "Payments" || first === "Deadlines")
              return <View key={first}>{extra(first)}</View>;
            if (["Notes", "Review"].includes(first))
              return (
                <View style={tile} key={first}>
                  {extra(first)}
                </View>
              );
            const columns =
              stack || group.length === 1
                ? [group]
                : [
                    group.filter((_, i) => i % 2 === 0),
                    group.filter((_, i) => i % 2 === 1),
                  ];
            return (
              <View key={first} style={{ flexDirection: "row", gap }}>
                {columns.map((col) => (
                  <View key={col[0]} style={{ flex: 1, gap }}>
                    {col.map((w) => (
                      <View key={w} style={tile}>
                        <Tile key={day} name={w} day={day} />
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            );
          })}
          {style.widgets && (
            <Button
              quiet
              label="Customize Today"
              onPress={() => useSheet.getState().show("Appearance")}
            />
          )}
          {backupDue(sql, date.getTime()) && (
            <Button
              quiet
              label="Backup due · review copies"
              onPress={() => useSheet.getState().show("Backups")}
            />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
