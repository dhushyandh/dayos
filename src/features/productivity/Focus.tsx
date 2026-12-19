import { Deck, Insight, Trend, Ring } from "../../shared/Visuals";
import {
  useStyle,
  Button,
  Choices,
  Field,
  Picture,
  Row,
  Type,
  useColors,
} from "../../shared/ui";
import { useState, useEffect } from "react";
import { Alert, View, AppState, useWindowDimensions } from "react-native";
import { useSession, useSheet, localDay } from "../../core/session";
import { message } from "../../core/ledger";
import {
  active,
  control,
  display,
  elapsed,
  finishedSession,
  history,
  insights,
  isBreak,
  lengthKey,
  links,
  Mode,
  modes,
  nextMode,
  preferences,
  Session,
  startFocus,
} from "../../core/focus";
import { weekdays } from "../../core/habits";
import { reminders } from "../../core/device";
import { Meter } from "./Habits";
function Clock({ s }: { s: Session }) {
  const [time, tick] = useState(Date.now);
  useEffect(() => {
    const update = () => tick(Date.now());
    const timer = setInterval(update, 1000),
      sub = AppState.addEventListener("change", update);
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  const spent = elapsed(s, time);
  return (
    <>
      <Type kind="hero">
        {display(
          s.duration ? Math.ceil((s.duration - spent) / 1000) * 1000 : spent,
        )}
      </Type>
      {!!s.duration && <Meter value={spent} total={s.duration} />}
    </>
  );
}
function Running({ s }: { s: Session }) {
  const {
    c: { sql },
    refresh,
  } = useSession();
  function press(action: "Pause" | "Resume" | "Stop") {
    try {
      control(sql, s.id, action);
      refresh();
    } catch (e) {
      Alert.alert(message(e));
    }
  }
  return (
    <>
      <Type kind="section">
        {s.mode}
        {s.round ? " · Round " + s.round + "/4" : ""}
      </Type>
      <Type tone="sub">
        {[
          s.running === null ? "Paused" : "Running",
          isBreak(s.mode) ? "" : s.category,
          s.taskName,
          s.projectName,
        ]
          .filter(Boolean)
          .join(" · ")}
      </Type>
      <Clock s={s} />
      <Row>
        {s.running === null ? (
          <Button label="Resume" onPress={() => press("Resume")} />
        ) : (
          <Button label="Pause" onPress={() => press("Pause")} />
        )}
        <Button quiet label="Stop & save" onPress={() => press("Stop")} />
      </Row>
      <Type tone="sub" kind="small">
        You can close this panel. Your timer stays on Today.
      </Type>
    </>
  );
}
function Start({ last }: { last?: Session }) {
  const {
      c: { sql },
      refresh,
    } = useSession(),
    settings = preferences(sql),
    options = links(sql);
  const initial = useSheet((s) => s.initialProject);
  const [mode, choose] = useState<Mode>(() =>
      initial ? "Pomodoro" : nextMode(last),
    ),
    [category, set] = useState<"Work" | "Study">(
      initial ? "Study" : (last?.category ?? "Work"),
    ),
    [task, link] = useState<string | null>(null),
    [project, assign] = useState<string | null>(initial ?? null),
    [notify, enable] = useState(!!settings.alerts),
    [error, warn] = useState(""),
    [open, toggle] = useState(false),
    [filter, find] = useState(""),
    [values, type] = useState({
      pomodoro: String(settings.pomodoro),
      short: String(settings.short),
      long: String(settings.long),
      countdown: String(settings.countdown),
    });
  const [limit, more] = useState(20);
  const matches = (r: { name: string }) =>
    r.name.toLowerCase().includes(filter.trim().toLowerCase());
  const matchedTasks = open ? options.tasks.filter(matches) : [],
    matchedProjects = open ? options.projects.filter(matches) : [];
  const key = mode === "Stopwatch" ? null : lengthKey[mode];
  function start() {
    try {
      if (key && !/^\d+$/.test(values[key]))
        return warn("Enter whole minutes.");
      const chosen = options.tasks.find((t) => t.id === task);
      startFocus(
        sql,
        {
          category,
          mode,
          task: isBreak(mode) ? null : task,
          project: isBreak(mode) ? null : (chosen?.project ?? project),
          alerts: +notify,
        },
        key ? { ...settings, [key]: Number(values[key]) } : settings,
      );
      refresh();
    } catch (e) {
      warn(message(e));
    }
  }
  return (
    <>
      {last && last.duration > 0 && last.elapsed === last.duration && (
        <Type tone="accent">
          {last.mode} complete · {display(last.elapsed)}
        </Type>
      )}
      <Choices
        values={modes}
        value={mode}
        set={(v) => {
          choose(v);
          warn("");
        }}
      />
      {mode === "Pomodoro" && (
        <Type tone="sub">
          Take a short break after each round and a long break after four. Start
          each interval when ready.
        </Type>
      )}
      {key && (
        <Field
          label="Minutes"
          keyboardType="number-pad"
          value={values[key]}
          maxLength={3}
          onChangeText={(v) => type({ ...values, [key]: v })}
        />
      )}
      {!isBreak(mode) && (
        <>
          <Choices
            values={["Work", "Study"] as const}
            value={category}
            set={set}
          />
          <Button
            quiet
            label={
              open
                ? "Hide links"
                : [
                    options.tasks.find((t) => t.id === task)?.name,
                    options.projects.find((p) => p.id === project)?.name,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Link a task or project"
            }
            onPress={() => toggle(!open)}
          />
          {open && (
            <>
              <Field
                label="Find task or project"
                value={filter}
                onChangeText={(text) => {
                  find(text);
                  more(20);
                }}
              />
              {!options.tasks.length && !options.projects.length && (
                <Type tone="sub">
                  Create a task or project in Planner first.
                </Type>
              )}
              {matchedTasks.slice(0, limit).map((t) => (
                <Button
                  key={t.id}
                  label={"Task · " + t.name}
                  quiet={task !== t.id}
                  onPress={() => {
                    link(task === t.id ? null : t.id);
                    assign(task === t.id ? null : t.project);
                  }}
                />
              ))}
              {matchedProjects.slice(0, limit).map((p) => (
                <Button
                  key={p.id}
                  label={"Project · " + p.name}
                  quiet={project !== p.id}
                  onPress={() => {
                    assign(project === p.id ? null : p.id);
                    if (options.tasks.find((t) => t.id === task)?.project)
                      link(null);
                  }}
                />
              ))}
              {Math.max(matchedTasks.length, matchedProjects.length) >
                limit && (
                <Button
                  quiet
                  label="Show more links"
                  onPress={() => more(limit + 20)}
                />
              )}
            </>
          )}
        </>
      )}
      {key && (
        <Button
          quiet
          label={
            notify ? "Completion alert on · turn off" : "Add a completion alert"
          }
          onPress={async () => {
            if (notify) return enable(false);
            try {
              if (await reminders()) enable(true);
              else warn("Check Android notification settings.");
            } catch {
              warn("Notifications unavailable.");
            }
          }}
        />
      )}
      {!!error && <Type tone="accent">{error}</Type>}
      <Button label={"Start " + mode.toLowerCase()} onPress={start} />
    </>
  );
}
function Summary({ s }: { s: Session }) {
  const hour12 = useStyle().clock === "12-hour";
  const c = useColors();
  return (
    <View
      style={{
        gap: 4,
        paddingVertical: 10,
        borderTopWidth: 1,
        borderColor: c.line,
      }}
    >
      <Type kind="button">
        {s.mode} · {display(s.elapsed)}
      </Type>
      <Type kind="small" tone="sub">
        {[
          new Date(s.started).toLocaleString("en-IN", { hour12 }),
          isBreak(s.mode) ? "" : s.category,
          s.taskName,
          s.projectName,
          s.duration === s.elapsed && s.duration ? "Complete" : "Stopped",
        ]
          .filter(Boolean)
          .join(" · ")}
      </Type>
    </View>
  );
}
export function Focus() {
  const {
      c: { sql },
    } = useSession(),
    { target, show } = useSheet(),
    current = active(sql),
    [limit, more] = useState(10);
  const sessions = history(sql, limit + 1);
  const linked = target ? finishedSession(sql, target) : null;
  return (
    <>
      <Picture id="desk" ratio={4.2} />
      {linked && <Summary s={linked} />}
      {current ? (
        <Running s={current} />
      ) : (
        <Start key={sessions[0]?.id ?? "new"} last={sessions[0]} />
      )}
      <Button
        quiet
        label="Productivity insights"
        onPress={() => show("Insights")}
      />
      <Type kind="section">Session history</Type>
      {linked && sessions.length === 1 ? (
        <Type tone="sub">Selected session shown above.</Type>
      ) : null}
      {!sessions.length && (
        <Type tone="sub">Finished and stopped sessions will appear here.</Type>
      )}
      {sessions
        .slice(0, limit)
        .filter((s) => s.id !== linked?.id)
        .map((s) => (
          <Summary key={s.id} s={s} />
        ))}
      {sessions.length > limit && (
        <Button quiet label="Show more" onPress={() => more(limit + 10)} />
      )}
    </>
  );
}
export function Now() {
  const {
      c: { sql },
    } = useSession(),
    show = useSheet((s) => s.show),
    s = active(sql);
  if (!s) return null;
  return (
    <View style={{ gap: 6 }}>
      <Row>
        <View style={{ flex: 1 }}>
          <Type kind="section">
            {s.mode}
            {s.running === null ? " · Paused" : ""}
          </Type>
        </View>
        <Button label="Open timer" quiet onPress={() => show("Focus")} />
      </Row>
      <Clock s={s} />
    </View>
  );
}
export function Insights() {
  const {
      c: { sql },
    } = useSession(),
    c = useColors(),
    show = useSheet((s) => s.show);
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const first = useStyle().first_day;
  const { width, fontScale } = useWindowDimensions(),
    compact = width / fontScale < 345;
  const data = insights(sql, localDay(new Date(now)), now, first),
    tasks = data.tasks;
  const signed = (n: number) => (n > 0 ? "+" + n : String(n));
  return (
    <>
      <Deck
        label="weekly insight"
        pages={[
          <Insight
            key="focus"
            title="Focus time · HH:MM:SS"
            tone={1}
            metric={display(data.ms).padStart(8, "00:")}
            detail="Study and work this week"
          >
            <Trend
              label="Daily focus time"
              values={data.rows.map((r) => r.ms)}
              color="#dfedbf"
              area
            />
          </Insight>,
          <Insight
            key="tasks"
            title="Tasks completed"
            tone={2}
            metric={String(data.completed)}
            detail="Daily completions this week"
          >
            <Trend
              label="Completed tasks by day"
              values={data.rows.map((r) => r.tasks)}
              color="#f0d0eb"
            />
          </Insight>,
          <Insight
            key="habits"
            title="Weekly habits"
            tone={3}
            metric={data.done + " of " + data.scheduled}
            detail={
              data.scheduled
                ? "Scheduled through today"
                : "No habits scheduled yet"
            }
          >
            <Ring
              size={78}
              slices={[
                {
                  start: 0,
                  length: data.scheduled
                    ? (100 * data.done) / data.scheduled
                    : 0,
                  color: "#addcde",
                },
              ]}
            />
          </Insight>,
        ]}
      />
      <Type>
        Week of {data.rows[0]!.day} · Today {display(data.today.ms)}
      </Type>
      <Type tone="sub">
        Study {display(data.study)} · Work {display(data.work)}
      </Type>
      <Type kind="small" tone="sub">
        Compared with the same weekdays last week, including the full last day
      </Type>
      <Type>
        Focus {signed(data.change.minutes)} min · Tasks{" "}
        {signed(data.change.tasks)}
        {data.change.habitPoints === null
          ? ""
          : " · Habits " + signed(data.change.habitPoints) + " pp"}
      </Type>
      {compact ? (
        <View style={{ gap: 8 }}>
          {data.rows.map((r, i) => (
            <View key={r.day} accessibilityLabel={r.day}>
              <Type kind="small">
                {weekdays[(i + (first === "Sunday" ? 6 : 0)) % 7]} ·{" "}
                {Math.floor(r.ms / 60000)} min · {r.tasks}{" "}
                {r.tasks === 1 ? "task" : "tasks"}
              </Type>
              <Meter value={r.ms} total={data.peak.ms} />
            </View>
          ))}
        </View>
      ) : (
        <>
          <View style={{ flexDirection: "row", gap: 4 }}>
            {data.rows.map((r, i) => (
              <View
                key={r.day}
                style={{ flex: 1, alignItems: "center", gap: 6 }}
              >
                <Type kind="label">{Math.floor(r.ms / 60000)}</Type>
                <View
                  style={{
                    height: 90,
                    justifyContent: "flex-end",
                    backgroundColor: c.muted,
                    width: 14,
                    borderRadius: 7,
                  }}
                >
                  <View
                    style={{
                      height: data.peak.ms ? (90 * r.ms) / data.peak.ms : 0,
                      borderRadius: 7,
                      backgroundColor:
                        r.day === data.today.day ? c.accent : c.sage,
                    }}
                  />
                </View>
                <Type kind="label">
                  {weekdays[(i + (first === "Sunday" ? 6 : 0)) % 7]}
                </Type>
                <Type kind="small">{r.tasks}</Type>
              </View>
            ))}
          </View>
          <Type kind="small" tone="sub">
            Focus minutes above · tasks completed below
          </Type>
        </>
      )}
      {data.peak.ms > 0 && <Type>Most focus time · {data.peak.day}</Type>}
      <Type kind="section">Habits</Type>
      <Type>
        {data.done} of {data.scheduled} scheduled through today
        {data.scheduled
          ? " · " + Math.round((100 * data.done) / data.scheduled) + "%"
          : ""}
      </Type>
      <Meter value={data.done} total={data.scheduled} />
      <Type kind="section">Tasks</Type>
      <Type>
        {data.completed} completed this week · {tasks.overdue} overdue
      </Type>
      <Type tone="sub">
        All time · {tasks.done} of {tasks.total} complete
        {tasks.total
          ? " · " + Math.round((100 * tasks.done) / tasks.total) + "%"
          : ""}
      </Type>
      <Button label="Weekly review" onPress={() => show("Weekly review")} />
      <Meter value={tasks.done} total={tasks.total} />
      <Row>
        <Button quiet label="Habits" onPress={() => show("Habits")} />
        <Button quiet label="Focus" onPress={() => show("Focus")} />
      </Row>
    </>
  );
}
