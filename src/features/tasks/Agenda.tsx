import { useState } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Briefcase,
  Layers,
} from "lucide-react-native";
import { clockText, weekStart } from "../../core/appearance";
import { useClock } from "../../shared/useClock";
import {
  nextAction,
  schedule,
  checklist,
  eventLength,
} from "../../core/dashboard";
import { useSession, useSheet } from "../../core/session";
import { plus } from "../../core/planning";
import { useColors, useStyle } from "../../shared/ui";
import { TodayHabits } from "../productivity/Habits";
import { Tile } from "../Dashboard";
import { Label, Card, row } from "../../shared/Mobile";

function format(day: string, options: Intl.DateTimeFormatOptions) {
  return new Date(day + "T12:00:00").toLocaleDateString("en-IN", options);
}
export function Agenda({
  today,
  day,
  select,
  go,
}: {
  today: string;
  day: string;
  select: (date: string) => void;
  go: (tab: string) => void;
}) {
  const {
      c: { sql },
    } = useSession(),
    editor = useSheet((s) => s.editor),
    c = useColors(),
    style = useStyle(),
    start = weekStart(day, style.first_day),
    events = schedule(sql, day),
    tasks = checklist(sql, day).rows;
  const [width, set] = useState(340),
    { fontScale } = useWindowDimensions(),
    short = width < 320 * fontScale;
  const dayTitle =
    day === today
      ? "Today’s Plan"
      : format(day, { weekday: "short", day: "numeric", month: "short" });
  const count = events.filter((r) => r.kind === "Event").length;
  const deadlines = events.length - count;
  return (
    <>
      <Card>
        <View style={[row, { flexWrap: "wrap" }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open calendar"
            style={{
              ...row,
              gap: 4,
              flex: 1,
              flexBasis: short ? "100%" : 0,
              minHeight: 44,
            }}
            onPress={() => go("Calendar")}
          >
            <Label font="Serif" size={20} style={{ flexShrink: 1 }}>
              {format(day, { month: "short", year: "numeric" })}
            </Label>
            <ChevronDown size={17} color={c.ink} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous week"
            style={{ padding: 11 }}
            onPress={() => select(plus(day, -7))}
          >
            <ChevronLeft color={c.sub} size={18} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={{
              borderWidth: 1,
              borderRadius: 20,
              borderColor: c.line,
              paddingHorizontal: 13,
              paddingVertical: 7,
            }}
            onPress={() => select(today)}
          >
            <Label font="Bold" color={c.accent}>
              Today
            </Label>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next week"
            style={{ padding: 11 }}
            onPress={() => select(plus(day, 7))}
          >
            <ChevronRight color={c.sub} size={18} />
          </Pressable>
        </View>
        <View
          style={[row, { flexWrap: "wrap", justifyContent: "center" }]}
          onLayout={(e) => set(e.nativeEvent.layout.width)}
        >
          {Array.from({ length: 7 }, (_, i) => {
            const d = plus(start, i),
              chosen = day === d,
              ink = chosen ? c.paper : c.ink;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={format(d, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
                accessibilityState={{ selected: chosen }}
                key={d}
                onPress={() => select(d)}
                style={{
                  flex: 1,
                  minWidth: Math.max(36, 32 * fontScale),
                  backgroundColor: chosen ? c.accent : "transparent",
                  alignItems: "center",
                  paddingVertical: 6,
                  gap: 3,
                  borderRadius: 12,
                }}
              >
                <Label color={ink} size={12}>
                  {format(d, { weekday: short ? "narrow" : "short" })}
                </Label>
                <Label font="Serif" size={20} lines={1} color={ink}>
                  {Number(d.slice(8))}
                </Label>
                <View
                  style={{
                    height: 4,
                    width: 4,
                    borderRadius: 2,
                    backgroundColor: d === today ? ink : "transparent",
                  }}
                />
              </Pressable>
            );
          })}
        </View>
      </Card>
      <Card>
        <View
          style={{
            ...row,
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 5,
          }}
        >
          <Label font="Serif" size={20}>
            {dayTitle}
          </Label>
          <Label color={c.sub}>
            {tasks.length} {tasks.length === 1 ? "Task" : "Tasks"} · {count}{" "}
            {count === 1 ? "Event" : "Events"}
            {deadlines
              ? " · " +
                deadlines +
                (deadlines === 1 ? " deadline" : " deadlines")
              : ""}
          </Label>
        </View>
        <View style={{ ...row, flexWrap: "wrap", gap: 16 }}>
          {(["Event", "Task", "Habit"] as const).map((mode) => (
            <Pressable
              key={mode}
              accessibilityRole="button"
              onPress={() => editor(mode, undefined, undefined, day)}
              style={{ minHeight: 46, justifyContent: "center" }}
            >
              <Label color={c.accent} size={14}>
                {"+ " + mode}
              </Label>
            </Pressable>
          ))}
        </View>
        {!events.length && <Label color={c.sub}>No events scheduled.</Label>}
        {events.map((e, i) => {
          const color = [c.sage, c.clay, c.lavender][i % 3] ?? c.accent,
            Icon =
              e.kind === "Freelance"
                ? Briefcase
                : i % 2
                  ? Layers
                  : CalendarDays;
          const detail = e.detail
            .split(" · ")
            .filter((part) => !e.title.includes(part))
            .join(" · ");
          return (
            <Pressable
              key={e.kind + e.id}
              accessibilityRole="button"
              style={{ ...row, gap: 7 }}
              onPress={() =>
                editor(e.kind === "Event" ? "Event" : "Freelance", e.id)
              }
            >
              <Label size={12} style={{ width: short ? 55 : 62 }}>
                {clockText(
                  e.time.split(" – ")[0] || "All day",
                  style.clock,
                ).toUpperCase()}
              </Label>
              <View
                style={{
                  alignItems: "center",
                  alignSelf: "stretch",
                  justifyContent: "center",
                }}
              >
                <View
                  style={{
                    position: "absolute",
                    width: 1,
                    top: i ? -6 : "50%",
                    bottom: i === events.length - 1 ? "50%" : -6,
                    backgroundColor: c.line,
                  }}
                />
                <View
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 5,
                    backgroundColor: color,
                  }}
                />
              </View>
              <View
                style={{
                  ...row,
                  flex: 1,
                  backgroundColor: color + "18",
                  borderRadius: 12,
                  padding: 10,
                  gap: 9,
                }}
              >
                <Icon color={color} size={19} />
                <View style={{ flex: 1, gap: 3 }}>
                  <Label font="Bold" size={14}>
                    {e.title}
                  </Label>
                  <Label color={c.sub}>
                    {[
                      detail,
                      eventLength(e.time) || clockText(e.time, style.clock),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Label>
                </View>
              </View>
            </Pressable>
          );
        })}
      </Card>
      <Card>
        <Tile
          name="Tasks"
          day={day}
          planner
          viewAll={() => editor("Today’s tasks", undefined, undefined, day)}
        />
      </Card>
      {day === today && <Suggestion items={events} />}
      <TodayHabits day={day} />
      {day === today && (
        <Card>
          <Tile name="Reminders" day={today} viewAll={() => go("Alerts")} />
        </Card>
      )}
    </>
  );
}

function Suggestion({ items }: { items: ReturnType<typeof schedule> }) {
  const {
      c: { sql },
    } = useSession(),
    editor = useSheet((s) => s.editor),
    c = useColors();
  const choice = nextAction(sql, items, useClock());
  if (!choice) return null;
  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        onPress={() => editor("Task details", choice.id)}
        style={{ gap: 6, minHeight: 44 }}
      >
        <Label color={c.accent} font="Bold">
          Fits the next {choice.available} min
        </Label>
        <Label font="Serif" size={19}>
          {choice.title}
        </Label>
        <Label color={c.sub}>
          {choice.minutes} min estimate · {choice.priority} priority · View task
          ›
        </Label>
      </Pressable>
    </Card>
  );
}
