import { Check, CalendarPlus, Bell } from "lucide-react-native";
import { clockText, weekStart } from "../../core/appearance";
import {
  FormGroup,
  Dropdown,
  OptionRow,
  useStyle,
  Button,
  Field,
  Type,
  Row,
  Choices,
  useColors,
} from "../../shared/ui";
import { saved } from "../../shared/feedback";
import { appointment } from "../../core/work";
import { useNotificationAccess } from "../../shared/useNotificationAccess";
import { useState } from "react";
import {
  Pressable,
  View,
  Alert,
  Linking,
  useWindowDimensions,
} from "react-native";
import { commitTime } from "../../core/timeInput";
import { useSession, useSheet, localDay } from "../../core/session";
import {
  agenda,
  suggestSlot,
  alarmDraft,
  Item,
  events,
  saveEvent,
  checkEventReminders,
  removeEvent,
  conflicts,
  fresh,
  EventDraft,
  categories,
  times,
} from "../../core/calendar";
import { enabled } from "../../core/local";
import { prefs, quiet } from "../../core/notices";
import { shift, message, dateValid } from "../../core/ledger";
import { plus, endOfMonth } from "../../core/planning";
import { rules, colours, projects } from "../../core/tasks";
import { reminders } from "../../core/device";
const shades = {
  Clay: "clay",
  Sage: "sage",
  Sky: "sky",
  Lavender: "lavender",
} as const;
function label(day: string, long = false) {
  return new Date(day + "T12:00").toLocaleDateString(
    "en-IN",
    long
      ? { month: "long", year: "numeric" }
      : { weekday: "short", day: "numeric", month: "short" },
  );
}

function Link({
  title,
  press,
  on = false,
}: {
  title: string;
  press: () => void;
  on?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        title === "‹"
          ? "Previous period"
          : title === "›"
            ? "Next period"
            : title
      }
      accessibilityState={{ selected: on }}
      onPress={press}
      style={{
        minHeight: 48,
        minWidth: 48,
        alignItems: "center",
        justifyContent: "center",
        borderBottomWidth: 2,
        borderColor: on ? c.accent : c.bg,
      }}
    >
      <Type kind="button" tone={on ? "accent" : "ink"}>
        {title}
      </Type>
    </Pressable>
  );
}
function List({ rows, group = false }: { rows: Item[]; group?: boolean }) {
  const style = useStyle(),
    c = useColors(),
    editor = useSheet((s) => s.editor);
  return (
    <View>
      {rows.map((r, i) => (
        <View key={r.day + r.id}>
          {group && rows[i - 1]?.day !== r.day && (
            <View style={{ marginTop: i ? 18 : 0, marginBottom: 6 }}>
              <Type kind="section">{label(r.day)}</Type>
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              editor(
                r.kind === "Payment" ? "Payment review" : r.kind,
                r.id,
                undefined,
                r.day,
              )
            }
            style={{
              borderTopWidth: 1,
              borderColor: c.line,
              paddingVertical: 14,
              flexDirection: "row",
              gap: 12,
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: 4,
                borderRadius: 4,
                alignSelf: "stretch",
                backgroundColor: c[shades[r.colour]],
              }}
            />
            <View style={{ flex: 1, gap: 4 }}>
              <Type kind="small" tone={shades[r.colour]}>
                {clockText(r.time, style.clock) || "All day"} · {r.detail}
              </Type>
              <Type kind="button">{r.title}</Type>
            </View>
            <Type tone="sub">›</Type>
          </Pressable>
        </View>
      ))}
    </View>
  );
}
export function TodayEvents({ day }: { day: string }) {
  const { c } = useSession(),
    rows = agenda(c.sql, day, day).filter(
      (r) => r.kind === "Event" || r.kind === "Freelance",
    );
  return rows.length ? (
    <View>
      <Type kind="section">On the calendar</Type>
      <List rows={rows} />
    </View>
  ) : null;
}
export function Calendar({
  today,
  initial = "",
  onSelect,
  initialView = "Month",
}: {
  today: string;
  initial?: string;
  onSelect?: (day: string) => void;
  initialView?: "Day" | "Month";
}) {
  const style = useStyle(),
    monday = (d: string) => weekStart(d, style.first_day);
  const {
      c: { sql },
    } = useSession(),
    editor = useSheet((s) => s.editor),
    c = useColors();
  const [picked, setPicked] = useState(initial),
    pick = (date: string) => {
      setPicked(date);
      onSelect?.(date);
    },
    day = picked || today,
    [view, choose] = useState<string>(initialView),
    [search, find] = useState(""),
    [open, toggle] = useState(false),
    [jump, type] = useState("");
  const month = day.slice(0, 7),
    monthly = view === "Month",
    weekly = view === "Week",
    grid = monthly || weekly;
  const start = monthly ? monday(month + "-01") : weekly ? monday(day) : day;
  const end = monthly
    ? plus(monday(endOfMonth(month)), 6)
    : weekly
      ? plus(start, 6)
      : view === "Agenda"
        ? plus(day, 29)
        : day;
  const rows = agenda(sql, start, end, search);
  const visible =
    monthly && !search.trim() ? rows.filter((r) => r.day === day) : rows;
  const marks = new Set(rows.map((r) => r.day));
  function move(n: number) {
    const next = monthly
      ? shift(month, n) + "-01"
      : plus(day, n * (weekly ? 7 : view === "Day" ? 1 : 30));
    if (next >= "1900-01-01" && next <= "2199-12-31") pick(next);
  }
  const weeks: string[] = [];
  if (grid) for (let x = start; x <= end; x = plus(x, 7)) weeks.push(x);
  return (
    <>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {["Day", "Week", "Month", "Agenda"].map((v) => (
          <Link key={v} on={view === v} title={v} press={() => choose(v)} />
        ))}
      </View>
      <Row>
        <View style={{ flex: 1 }}>
          <Type kind="section">{label(day, true)}</Type>
        </View>
        <Link title="‹" press={() => move(-1)} />
        <Link title="›" press={() => move(1)} />
      </Row>
      {grid && (
        <View style={{ gap: 2 }}>
          <View style={{ flexDirection: "row" }}>
            {(style.first_day === "Monday"
              ? ["M", "T", "W", "T", "F", "S", "S"]
              : ["S", "M", "T", "W", "T", "F", "S"]
            ).map((x, i) => (
              <View key={i} style={{ flex: 1, alignItems: "center" }}>
                <Type kind="label" tone="sub">
                  {x}
                </Type>
              </View>
            ))}
          </View>
          {weeks.map((w) => (
            <View key={w} style={{ flexDirection: "row" }}>
              {Array.from({ length: 7 }, (_, i) => {
                const date = plus(w, i),
                  active = date === day;
                return (
                  <Pressable
                    key={date}
                    accessibilityLabel={
                      date + (marks.has(date) ? ", scheduled" : "")
                    }
                    accessibilityState={{ selected: active }}
                    accessibilityRole="button"
                    onPress={() => {
                      pick(date);
                      if (weekly) choose("Day");
                    }}
                    style={{
                      flex: 1,
                      minHeight: 48,
                      justifyContent: "center",
                      alignItems: "center",
                      borderRadius: 18,
                      backgroundColor: active
                        ? c.ink
                        : date === today
                          ? c.muted
                          : c.bg,
                    }}
                  >
                    <Type
                      tone={
                        active
                          ? "bg"
                          : date === today
                            ? "accent"
                            : monthly && !date.startsWith(month)
                              ? "sub"
                              : "ink"
                      }
                    >
                      {Number(date.slice(-2))}
                    </Type>
                    <View
                      style={{
                        width: 5,
                        height: 5,
                        borderRadius: 3,
                        backgroundColor: marks.has(date)
                          ? active
                            ? c.bg
                            : c.accent
                          : "transparent",
                      }}
                    />
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      )}
      <Row>
        <Link title="Today" press={() => pick("")} />
        <Link
          title={open ? "Close" : "Find"}
          press={() => {
            toggle(!open);
            find("");
            type("");
          }}
        />
        <View style={{ flex: 1 }} />
        <Button
          label="+ Event"
          onPress={() => editor("Event", undefined, undefined, day)}
        />
      </Row>
      {open && (
        <>
          <Field
            label="Search this period"
            value={search}
            onChangeText={find}
          />
          <Field
            label="Go to date · DD-MM-YYYY"
            value={jump}
            onChangeText={type}
          />
          <Button
            quiet
            label="Go to date"
            disabled={
              !dateValid(jump) || jump < "1900-01-01" || jump > "2199-12-31"
            }
            onPress={() => pick(jump)}
          />
        </>
      )}
      <Type kind="section">
        {search.trim()
          ? "Search results"
          : view === "Agenda"
            ? "Next 30 days"
            : weekly
              ? "Week of " + label(start)
              : label(day)}
      </Type>
      {visible.length ? (
        <List
          rows={visible}
          group={weekly || !!search.trim() || view === "Agenda"}
        />
      ) : (
        <Type tone="sub">
          {search.trim() ? "No matches in this period." : "Nothing scheduled."}
        </Type>
      )}
    </>
  );
}
export function EventForm({ done }: { done: () => void }) {
  const {
      c: { sql },
    } = useSession(),
    { mode, target, initialDay, initialProject, purpose, editor } = useSheet();
  const [prior] = useState(() =>
    target ? events(sql, "2199-12-31").find((e) => e.id === target) : undefined,
  );
  const [d, set] = useState<EventDraft>(
      () =>
        prior ??
        suggestSlot({
          ...fresh(initialDay || localDay(new Date()), prefs(sql).lead),
          project: initialProject ?? null,
          ...(mode === "Reminder" || mode === "Alarm"
            ? { category: "Reminder" as const, offsets: ["At start" as const] }
            : {}),
          ...(initialProject && purpose
            ? appointment(
                initialDay || localDay(new Date()),
                initialProject,
                projects(sql).find((p) => p.id === initialProject)?.name ?? "",
                purpose,
              )
            : {}),
        }),
    ),
    { step, openStep, back: goBack } = useSheet(),
    [error, warn] = useState("");
  const access = useNotificationAccess(d.offsets.length > 0);
  const [simple, setSimple] = useState(mode === "Alarm" && !target);
  const [timed, timing] = useState(!!d.starts);
  const wide = useWindowDimensions().width >= 560;
  if (target && !prior) return <Type>Event no longer available.</Type>;
  const options = projects(sql);
  function change(p: Partial<EventDraft>) {
    set({ ...d, ...p });
    warn("");
  }
  function commit(next = d) {
    try {
      checkEventReminders(next, prior);
      saveEvent(sql, next, prior);
      saved(
        next.start === localDay(new Date())
          ? "Saved to Today · Agenda"
          : "Saved to calendar · " + next.start,
      );
      done();
    } catch (e) {
      warn(message(e));
    }
  }
  function save() {
    try {
      const next = timed
        ? { ...d, starts: commitTime(d.starts), ends: commitTime(d.ends) }
        : d;
      if (next !== d) set(next);
      if (timed && (!next.starts || !next.ends))
        return warn("Enter both times.");
      const hits = conflicts(sql, next, target);
      if (hits.length)
        Alert.alert("Schedule conflict", hits.slice(0, 4).join(", "), [
          { text: "Keep editing" },
          { text: "Save anyway", onPress: () => commit(next) },
        ]);
      else commit(next);
    } catch (e) {
      warn(message(e));
    }
  }
  const permissionControl = d.offsets.length > 0 &&
    access !== "checking" &&
    access !== "granted" && (
      <Button
        quiet
        label={
          access === "blocked" ? "Open Android settings" : "Allow notifications"
        }
        onPress={async () => {
          try {
            warn("");
            if (access === "blocked") return await Linking.openSettings();
            if (!(await reminders()))
              warn("Notifications are off. Check Android settings.");
          } catch {
            warn("Check notification settings.");
          }
        }}
      />
    );

  if (simple)
    return (
      <>
        <Type kind="section">Set an alarm</Type>
        <FormGroup>
          <Field
            label="Alarm name"
            placeholder="Wake up, stretch, call home…"
            value={d.title}
            onChangeText={(title) => change({ title })}
            maxLength={160}
          />
          <Field
            label="Time (HH:MM)"
            value={d.starts}
            onChangeText={(starts) => change({ starts })}
          />
          <Field
            label="Date (DD-MM-YYYY)"
            value={d.start}
            onChangeText={(start) => change({ start, end: start })}
          />
          <Dropdown
            label="Repeat"
            values={rules}
            value={d.repeat}
            set={(repeat) => change({ repeat })}
          />
        </FormGroup>
        <Type tone="sub">
          One notification per occurrence with a 10-minute snooze. Quiet hours
          can delay it. Sound follows Android settings.
        </Type>
        {!enabled(sql, "calendar") && (
          <Button
            quiet
            label="Calendar alerts paused · Open settings"
            onPress={() => editor("Alert preferences")}
          />
        )}
        {permissionControl}
        {!!error && <Type tone="accent">{error}</Type>}
        <Button
          label="Set alarm"
          icon={Bell}
          onPress={() => {
            try {
              if (access !== "granted" || !enabled(sql, "calendar"))
                return warn("Enable calendar notifications first.");
              const next = alarmDraft({ ...d, starts: commitTime(d.starts) });
              const fire = new Date(next.start + "T" + next.starts).getTime();
              if (quiet(fire, prefs(sql)) !== fire)
                return Alert.alert(
                  "During quiet hours",
                  "This alert will wait until quiet hours end.",
                  [
                    { text: "Change time" },
                    { text: "Save anyway", onPress: () => commit(next) },
                  ],
                );
              commit(next);
            } catch (e) {
              warn(message(e));
            }
          }}
        />
        <Button
          quiet
          label="More reminder options"
          onPress={() => setSimple(false)}
        />
      </>
    );
  if (step)
    return (
      <>
        <Field
          label="Location"
          value={d.location}
          onChangeText={(location) => change({ location })}
        />
        <Field
          label="Description"
          multiline
          value={d.description}
          onChangeText={(description) => change({ description })}
        />
        <Dropdown
          label="Repeat"
          values={rules}
          value={d.repeat}
          set={(repeat) => change({ repeat })}
        />
        <Type>Remind me · {d.starts ? "before start" : "from 09:00"}</Type>
        <Choices
          values={times}
          value={d.offsets}
          set={(v) =>
            change({
              offsets: d.offsets.includes(v)
                ? d.offsets.filter((x) => x !== v)
                : [...d.offsets, v],
            })
          }
        />
        {permissionControl}
        {!!error && <Type tone="accent">{error}</Type>}
        <Type>Colour</Type>
        <Choices
          values={colours}
          value={d.colour}
          set={(colour) => change({ colour })}
        />
        {!!options.length && (
          <>
            <Type>Project</Type>
            {options.map((p) => (
              <Button
                key={p.id}
                quiet={p.id !== d.project}
                label={p.name}
                onPress={() =>
                  change({ project: p.id === d.project ? null : p.id })
                }
              />
            ))}
          </>
        )}
        <Button label="Done" onPress={() => goBack()} />
      </>
    );
  return (
    <>
      {prior && prior.repeat !== "Never" && (
        <Type tone="accent">
          Changes apply to the entire series starting {prior.start}.
        </Type>
      )}
      <FormGroup>
        <Field
          emphasis="title"
          icon={CalendarPlus}
          placeholder="What’s happening?"
          label="Event title"
          value={d.title}
          maxLength={160}
          onChangeText={(title) => change({ title })}
        />
      </FormGroup>
      <FormGroup>
        <Field
          label="Start date · DD-MM-YYYY"
          value={d.start}
          onChangeText={(start) =>
            change({ start, end: d.start === d.end ? start : d.end })
          }
        />
        <Choices
          values={["Timed", "All day"]}
          value={timed ? "Timed" : "All day"}
          set={(v) => {
            timing(v === "Timed");
            change(
              v === "Timed"
                ? { starts: "09:00", ends: "10:00" }
                : { starts: "", ends: "" },
            );
          }}
        />
        {timed && (
          <View style={{ flexDirection: wide ? "row" : "column", gap: 12 }}>
            <View style={wide ? { flex: 1 } : undefined}>
              <Field
                label="Start · HH:mm"
                value={d.starts}
                onChangeText={(starts) => change({ starts })}
              />
            </View>
            <View style={wide ? { flex: 1 } : undefined}>
              <Field
                label="End · HH:mm"
                value={d.ends}
                onChangeText={(ends) => change({ ends })}
              />
            </View>
          </View>
        )}
        <Field
          label="End date · DD-MM-YYYY"
          value={d.end}
          onChangeText={(end) => change({ end })}
        />
      </FormGroup>
      <FormGroup>
        <Dropdown
          label="Category"
          values={categories}
          value={d.category}
          set={(category) => change({ category })}
        />
      </FormGroup>
      <OptionRow
        icon={Bell}
        label="Repeat, reminders & details"
        onPress={() => openStep("Event options")}
      />
      {!!d.offsets.length && (
        <Type tone="sub">Reminders · {d.offsets.join(", ")}</Type>
      )}
      {permissionControl}
      {!!error && <Type tone="accent">{error}</Type>}
      {prior && (
        <Button
          quiet
          label="Create follow-up task"
          onPress={() =>
            editor(
              "Task",
              undefined,
              prior.project ?? undefined,
              undefined,
              undefined,
              {
                title: "Follow up · " + prior.title,
                description:
                  prior.title +
                  " · " +
                  prior.start +
                  " " +
                  prior.starts +
                  "\n" +
                  "dayos-event:" +
                  prior.id,
              },
            )
          }
        />
      )}
      <Button icon={Check} label="Save event" onPress={save} />
      {prior && (
        <Button
          quiet
          destructive
          label={prior.repeat === "Never" ? "Delete event" : "Delete series"}
          onPress={() =>
            Alert.alert(
              "Delete " + prior.title + "?",
              "This removes the event and every occurrence.",
              [
                { text: "Cancel" },
                {
                  text: "Delete",
                  style: "destructive",
                  onPress: () => {
                    try {
                      removeEvent(sql, prior);
                      done();
                    } catch (e) {
                      warn(message(e));
                    }
                  },
                },
              ],
            )
          }
        />
      )}
    </>
  );
}
