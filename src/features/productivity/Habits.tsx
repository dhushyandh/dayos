import {
  useStyle,
  Button,
  Type,
  Row,
  Field,
  Picture,
  useColors,
  Choices,
} from "../../shared/ui";
import { weekStart, clockText } from "../../core/appearance";
import { commitTime } from "../../core/timeInput";
import { useState } from "react";
import { Alert, Pressable, View } from "react-native";
import {
  BookOpen,
  Sun,
  Leaf,
  Heart,
  Droplet,
  Footprints,
  Flame,
  Check,
  Plus,
  Minus,
  Circle,
} from "lucide-react-native";
import Svg, { Circle as Arc } from "react-native-svg";
import { useSession, useSheet, localDay } from "../../core/session";
import {
  Habit,
  blankHabit,
  HabitDraft,
  saveHabit,
  habits,
  habitDay,
  timeline,
  logHabit,
  changeHabit,
  appearances,
  setAppearance,
  weekdays,
  weekday,
  symbols,
  frequencies,
  Progress,
} from "../../core/habits";
import { preferences } from "../../core/focus";
import { colours } from "../../core/tasks";
import { plus, endOfMonth } from "../../core/planning";
import { dateValid, message, shift } from "../../core/ledger";
import { enabled } from "../../core/local";
import { reminders } from "../../core/device";
const icons = {
  Book: BookOpen,
  Sun,
  Leaf,
  Heart,
  Water: Droplet,
  Walk: Footprints,
};
const shades = {
  Clay: "clay",
  Sage: "sage",
  Sky: "sky",
  Lavender: "lavender",
} as const;
const today = () => localDay(new Date());
function useHabits() {
  const {
    c: { sql },
    refresh,
  } = useSession();
  function act(fn: () => void) {
    try {
      fn();
      refresh();
    } catch (e) {
      Alert.alert("Habits", message(e));
    }
  }
  return { sql, act };
}
export function Meter({ value, total }: { value: number; total: number }) {
  const c = useColors();
  return (
    <View
      style={{
        backgroundColor: c.line,
        borderRadius: 4,
        height: 6,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          width: `${total ? Math.min(value / total, 1) * 100 : 0}%`,
          backgroundColor: c.clay,
          height: 6,
          borderRadius: 4,
        }}
      />
    </View>
  );
}
export function HabitForm({
  prior,
  initialDay,
  done,
}: {
  prior?: Habit;
  initialDay?: string;
  done: () => void;
}) {
  const {
    c: { sql },
    refresh,
  } = useSession();
  const [d, set] = useState<HabitDraft>(
      () => prior ?? blankHabit(initialDay || today()),
    ),
    [count, setCount] = useState((prior?.target ?? 1) > 1),
    [amount, type] = useState(String(prior?.target || 1)),
    [error, warn] = useState("");
  function patch(change: Partial<HabitDraft>) {
    set((old) => ({ ...old, ...change }));
    warn("");
  }
  function save() {
    const next = { ...d, reminder: commitTime(d.reminder) };
    if (next.reminder !== d.reminder) set(next);
    try {
      saveHabit(
        sql,
        {
          ...next,
          target:
            count && /^\d+$/.test(amount) ? Number(amount) : count ? 0 : 1,
        },
        today(),
        prior,
      );
      refresh();
      done();
    } catch (e) {
      warn(message(e));
    }
  }
  return (
    <>
      <Field
        label="Habit name"
        value={d.name}
        maxLength={80}
        placeholder="Read a chapter"
        onChangeText={(name) => patch({ name })}
      />
      <Field
        label="Description"
        value={d.description}
        multiline
        onChangeText={(description) => patch({ description })}
      />
      {prior ? (
        <Type tone="sub">
          Started {d.start} · Schedule changes apply from today. Logged days
          keep their target.
        </Type>
      ) : (
        <Field
          label="Start date · DD-MM-YYYY"
          value={d.start}
          onChangeText={(start) => patch({ start })}
        />
      )}
      <Type>Repeat</Type>
      <Choices
        values={frequencies}
        value={d.frequency}
        set={(frequency) =>
          patch({
            frequency,
            weekdays:
              frequency === "Weekly"
                ? 1 << weekday(!prior && dateValid(d.start) ? d.start : today())
                : d.weekdays,
          })
        }
      />
      {d.frequency !== "Daily" && (
        <Choices
          values={weekdays}
          value={weekdays.filter((_, i) => !!(d.weekdays & (1 << i)))}
          set={(v) => {
            const bit = 1 << weekdays.indexOf(v);
            patch({
              weekdays: d.frequency === "Weekly" ? bit : d.weekdays ^ bit,
            });
          }}
        />
      )}
      <Type>Goal</Type>
      <Choices
        values={["Once", "Count"]}
        value={count ? "Count" : "Once"}
        set={(v) => {
          setCount(v === "Count");
          if (amount === "1") type("2");
        }}
      />
      {count && (
        <Field
          label="Target per scheduled day"
          value={amount}
          onChangeText={type}
          keyboardType="number-pad"
          maxLength={4}
        />
      )}
      <Type>Icon</Type>
      <Choices
        values={symbols}
        value={d.icon}
        set={(icon) => patch({ icon })}
      />
      <Type>Accent</Type>
      <Choices
        values={colours}
        value={d.colour}
        set={(colour) => patch({ colour })}
      />
      {d.reminder ? (
        <>
          <Field
            label="Habit alert · HH:mm"
            value={d.reminder}
            onChangeText={(reminder) => patch({ reminder })}
          />
          <Choices
            values={["07:00", "13:00", "19:00"]}
            value={d.reminder}
            set={(reminder) => patch({ reminder })}
          />
          <Type kind="small" tone="sub">
            {enabled(sql, "routine")
              ? "Only on scheduled days, while the habit is unfinished."
              : "Routine alerts are paused. Open Alerts → Settings to enable them."}
          </Type>
          <Button
            label="Remove reminder"
            quiet
            onPress={() => patch({ reminder: "" })}
          />
        </>
      ) : (
        <Button
          label="Add habit alert"
          quiet
          onPress={async () => {
            try {
              if (await reminders()) patch({ reminder: "09:00" });
              else warn("Allow notifications in Android settings.");
            } catch {
              warn("Could not enable notifications.");
            }
          }}
        />
      )}
      {!!error && <Type tone="accent">{error}</Type>}
      <Button label="Save habit" onPress={save} />
    </>
  );
}
function Log({ h, r }: { h: Habit; r: Progress }) {
  const { sql, act } = useHabits(),
    color = useColors()[shades[h.colour]];
  if (!r.target || h.status !== "Active" || r.day > today()) return null;
  const Icon = r.done ? Check : r.target > 1 ? Plus : Circle;
  function change(action: "add" | "undo" | "finish") {
    act(() => logHabit(sql, h.id, r.day, today(), action));
  }
  return (
    <Row>
      {r.amount > 0 && !r.done && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={"Undo one " + h.name}
          style={{
            width: 44,
            height: 48,
            alignItems: "center",
            justifyContent: "center",
          }}
          onPress={() => change("undo")}
        >
          <Minus size={20} color={color} />
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={(r.done ? "Undo " : "Log ") + h.name}
        onPress={() => change(r.done ? "undo" : "add")}
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: color,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon color={color} size={22} />
      </Pressable>
    </Row>
  );
}
function HabitRow({ h, r, open }: { h: Habit; r: Progress; open: () => void }) {
  const layout = useStyle(),
    c = useColors(),
    Icon = icons[h.icon];
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingVertical: 10,
        borderTopWidth: 1,
        borderColor: c.line,
      }}
    >
      <Icon size={21} color={c[shades[h.colour]]} />
      <Pressable
        accessibilityRole="button"
        onPress={open}
        style={{ flex: 1, minHeight: 48, justifyContent: "center", gap: 3 }}
      >
        <Type kind="button">{h.name}</Type>
        <Type tone="sub" kind="small">
          {h.status !== "Active"
            ? h.status
            : r.target
              ? r.amount + " / " + r.target
              : h.frequency}
          {h.reminder ? " · " + clockText(h.reminder, layout.clock) : ""}
        </Type>
        {r.target > 1 && h.status === "Active" && (
          <Meter value={r.amount} total={r.target} />
        )}
      </Pressable>
      <Log h={h} r={r} />
    </View>
  );
}
export function TodayHabits({ day }: { day: string }) {
  const { sql } = useHabits(),
    editor = useSheet((s) => s.editor);
  const rows = habitDay(sql, day)
    .filter((r) => r.habit.status === "Active" && r.target)
    .map(({ habit: h, ...r }) => ({ h, r }));
  if (!rows.length) return null;
  const done = rows.filter((x) => x.r.done).length;
  return (
    <View style={{ gap: 8 }}>
      <Row>
        <View style={{ flex: 1 }}>
          <Type kind="section">
            Habits · {done}/{rows.length}
          </Type>
        </View>
        <Button quiet label="View all" onPress={() => editor("Habits")} />
      </Row>
      <Meter value={done} total={rows.length} />
      {rows.map(({ h, r }) => (
        <HabitRow
          key={h.id}
          h={h}
          r={r}
          open={() => editor("Habits", h.id, undefined, day)}
        />
      ))}
    </View>
  );
}
function Detail({
  h,
  initial,
  edit,
}: {
  h: Habit;
  initial: string;
  edit: () => void;
}) {
  const layout = useStyle(),
    sunday = layout.first_day === "Sunday",
    monday = (d: string) => weekStart(d, layout.first_day);
  const { sql, act } = useHabits(),
    c = useColors(),
    t = today(),
    [day, pick] = useState(initial),
    month = day.slice(0, 7),
    first = month + "-01",
    offset = (weekday(first) + Number(sunday)) % 7,
    color = c[shades[h.colour]];
  const line = timeline(sql, h.id),
    selected = line.at(day),
    stats = line.streak(t),
    style = preferences(sql).appearance;
  const cells = line.range(first, endOfMonth(month)),
    weekly = line
      .range(monday(day), plus(monday(day), 6))
      .filter((x) => x.target);
  const monthly = cells.filter((x) => x.target && x.day <= t),
    finished = monthly.filter((x) => x.done).length,
    weekCount = weekly.filter((x) => x.done).length;
  function move(n: number) {
    const d = shift(month, n) + "-01";
    if (d >= "1900-01-01" && d <= "2199-12-31") pick(d);
  }
  function status(s: Habit["status"]) {
    act(() => changeHabit(sql, h, s, t));
  }
  return (
    <>
      <Type kind="title">{h.name}</Type>
      {!!h.description && <Type>{h.description}</Type>}
      <Type tone="sub">
        {h.status} ·{" "}
        {h.frequency === "Daily"
          ? "Daily"
          : weekdays.filter((_, i) => h.weekdays & (1 << i)).join(", ")}{" "}
        · Goal {h.target}
        {h.reminder ? " · " + clockText(h.reminder, layout.clock) : ""}
      </Type>
      <Row>
        {style === "Flame" && <Flame color={color} size={36} />}
        {style === "Ring" && (
          <Svg width={52} height={52}>
            <Arc
              cx={26}
              cy={26}
              r={21}
              fill="none"
              stroke={c.line}
              strokeWidth={5}
            />
            <Arc
              cx={26}
              cy={26}
              r={21}
              fill="none"
              stroke={color}
              strokeWidth={5}
              strokeDasharray={[
                (132 * stats.current) / Math.max(1, stats.longest),
                132,
              ]}
              rotation={-90}
              origin="26,26"
            />
          </Svg>
        )}
        <Type kind="hero">{stats.current}</Type>
        <View style={{ flex: 1 }}>
          <Type>Current streak</Type>
          <Type tone="sub" kind="small">
            Best {stats.longest} · {stats.total} completed days
          </Type>
        </View>
      </Row>
      <Type kind="section">
        {month} · {finished}/{monthly.length} so far
      </Type>
      <Row>
        <Button label="Previous" quiet onPress={() => move(-1)} />
        <Button label="Today" quiet onPress={() => pick(t)} />
        <Button label="Next" quiet onPress={() => move(1)} />
      </Row>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {(sunday ? [weekdays[6], ...weekdays.slice(0, 6)] : weekdays).map(
          (w) => (
            <View key={w} style={{ width: "14.28%", alignItems: "center" }}>
              <Type kind="label" tone="sub">
                {w.slice(0, 1)}
              </Type>
            </View>
          ),
        )}
        {Array.from({ length: offset }, (_, i) => (
          <View key={i} style={{ width: "14.28%" }} />
        ))}
        {cells.map((r) => (
          <Pressable
            key={r.day}
            accessibilityRole="button"
            accessibilityLabel={
              r.day +
              (r.target ? ", " + r.amount + " of " + r.target : ", rest")
            }
            accessibilityState={{ selected: r.day === day }}
            onPress={() => pick(r.day)}
            style={{ width: "14.28%", minHeight: 48, padding: 2 }}
          >
            <View
              style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 12,
                borderWidth: 2,
                borderColor: r.day === day ? c.ink : c.bg,
                backgroundColor: r.done
                  ? color
                  : r.amount
                    ? color + "55"
                    : r.target
                      ? c.muted
                      : c.bg,
              }}
            >
              <Type
                kind="small"
                tone={r.done ? "bg" : r.target ? "ink" : "sub"}
              >
                {Number(r.day.slice(-2))}
              </Type>
            </View>
          </Pressable>
        ))}
      </View>
      <Type tone="sub" kind="small">
        Solid · completed Tint · partial Blank · rest
      </Type>
      <Type>
        {day} ·{" "}
        {selected.target
          ? selected.amount + " of " + selected.target
          : "Not scheduled"}
      </Type>
      <Row>
        <Log h={h} r={selected} />
        {h.status === "Active" &&
          day <= t &&
          selected.target > 1 &&
          !selected.done && (
            <Button
              label="Finish goal"
              onPress={() => act(() => logHabit(sql, h.id, day, t, "finish"))}
            />
          )}
      </Row>
      <Type>
        Week of {monday(day)} · {weekCount}/{weekly.length}
      </Type>
      <Meter value={weekCount} total={weekly.length} />
      <Row>
        <Button quiet label="Edit habit" onPress={edit} />
        <Button
          quiet
          label={
            h.status === "Active"
              ? "Pause"
              : h.status === "Archived"
                ? "Restore"
                : "Resume"
          }
          onPress={() => status(h.status === "Active" ? "Paused" : "Active")}
        />
        {h.status !== "Archived" && (
          <Button quiet label="Archive" onPress={() => status("Archived")} />
        )}
      </Row>
    </>
  );
}
export function Habits() {
  const { sql, act } = useHabits(),
    { target, initialDay, editor, show } = useSheet();
  const t = today(),
    rows = habitDay(sql, t).map(({ habit: h, ...r }) => ({ h, r })),
    h = rows.find((x) => x.h.id === target)?.h;
  const due = rows.filter((x) => x.h.status === "Active" && x.r.target),
    done = due.filter((x) => x.r.done).length;

  if (h)
    return (
      <>
        <Detail
          key={h.id}
          h={h}
          initial={h.id === target && initialDay ? initialDay : t}
          edit={() => editor("Habit", h.id)}
        />
      </>
    );
  return (
    <>
      <Picture id="rest" ratio={3.8} />
      <Row>
        <View style={{ flex: 1 }}>
          <Type kind="section">
            Today · {done}/{due.length}
          </Type>
        </View>
        <Button label="+ Habit" onPress={() => show("Habit")} />
      </Row>
      <Meter value={done} total={due.length} />
      {!due.length && <Type tone="sub">No habits scheduled today.</Type>}
      {["Today", "Not scheduled today", "Paused", "Archived"].map((group) => {
        const subset = rows.filter(
          (x) =>
            group ===
            (x.h.status === "Active"
              ? x.r.target
                ? "Today"
                : "Not scheduled today"
              : x.h.status),
        );
        return subset.length ? (
          <View key={group}>
            {group !== "Today" && <Type kind="section">{group}</Type>}
            {subset.map(({ h, r }) => (
              <HabitRow
                key={h.id}
                h={h}
                r={r}
                open={() => editor("Habits", h.id)}
              />
            ))}
          </View>
        ) : null;
      })}
      <Type kind="section">Streak style</Type>
      <Choices
        values={appearances}
        value={preferences(sql).appearance}
        set={(a) => act(() => setAppearance(sql, a))}
      />
    </>
  );
}
export function HabitEditor({ done }: { done: () => void }) {
  const { sql } = useHabits(),
    { target, initialDay } = useSheet();
  const prior = target ? habits(sql).find((h) => h.id === target) : undefined;
  return target && !prior ? (
    <Type>Habit unavailable.</Type>
  ) : (
    <HabitForm initialDay={initialDay} prior={prior} done={done} />
  );
}
