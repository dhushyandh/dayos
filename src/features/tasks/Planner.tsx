import { useClock } from "../../shared/useClock";
import { estimateBalance, focusedTime, display } from "../../core/focus";
import { Header, TabsRow } from "../Dashboard";
import { Agenda } from "./Agenda";
import { saved } from "../../shared/feedback";
import { noteLabels } from "../../core/notes";
import {
  useStyle,
  Button,
  Page,
  Row,
  Type,
  Choices,
  Field,
  useColors,
} from "../../shared/ui";
import { clockText } from "../../core/appearance";
import { Calendar } from "../calendar/Calendar";
import { Alerts } from "../calendar/Alerts";
import { useEffect, useState, useRef } from "react";
import { View, Pressable, Alert, AppState } from "react-native";
import Swipeable, {
  SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";
import {
  Circle,
  CheckCircle2,
  BookOpen,
  Folder,
  Briefcase,
  House,
  ChevronDown,
  ChevronUp,
} from "lucide-react-native";
import { useSession, useSheet, localDay } from "../../core/session";
import { message, money } from "../../core/ledger";
import { plus } from "../../core/planning";
import {
  Task,
  task,
  Filter,
  projects,
  readDraft,
  projectDraft,
  tasks,
  overdueCount,
  movePlannedTasks,
  reviewCounts,
  changeStatus,
  duplicate,
  complete,
  reorder,
  setStep,
  views,
  levels,
  phases,
} from "../../core/tasks";
import { Attachments } from "./Editor";
const glyphs = { Folder, Book: BookOpen, Briefcase, Home: House };
const shades = {
  Clay: "clay",
  Sage: "sage",
  Sky: "sky",
  Lavender: "lavender",
} as const;
function useWork() {
  const { c, refresh, p } = useSession(),
    editor = useSheet((s) => s.editor),
    color = useColors();
  function act(fn: () => void) {
    try {
      fn();
      refresh();
      return true;
    } catch (e) {
      Alert.alert("Planner", message(e));
      return false;
    }
  }
  return { sql: c.sql, act, editor, color, p };
}
function Link({ label, press }: { label: string; press: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={press}
      style={{ minHeight: 48, justifyContent: "center" }}
    >
      <Type kind="button" tone="accent">
        {label}
      </Type>
    </Pressable>
  );
}
function Progress({
  finished,
  total,
  tint,
}: {
  finished: number;
  total: number;
  tint?: string;
}) {
  const c = useColors(),
    percent = total ? Math.floor((finished * 100) / total) : 0;
  return (
    <View style={{ gap: 8 }}>
      <Row>
        <Type kind="small" tone="sub">
          {finished} of {total} complete
        </Type>
        <View style={{ flex: 1 }} />
        <Type kind="small" tone="accent">
          {percent}%
        </Type>
      </Row>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: c.line }}>
        <View
          style={{
            height: 6,
            borderRadius: 3,
            backgroundColor: tint ?? c.clay,
            width: `${percent}%`,
          }}
        />
      </View>
    </View>
  );
}
function TaskRow({
  item: t,
  day,
  selected,
  select,
  finish,
}: {
  item: Task;
  day: string;
  selected?: boolean;
  select: () => void;
  finish: () => void;
}) {
  const { editor, color } = useWork(),
    swipe = useRef<SwipeableMethods>(null);
  const cancelled = t.status === "Cancelled",
    selecting = selected !== undefined;
  const checked = selecting ? selected : !!t.done,
    Icon = checked ? CheckCircle2 : Circle;
  const style = useStyle();
  const meta = [
    t.due && t.due !== day
      ? (t.due < day && !t.done && !cancelled ? "Overdue · " : "") + t.due
      : "",
    clockText(t.remind, style.clock),
    t.minutes ? t.minutes + " min" : "",
    t.projectName,
    t.checks ? t.checked + "/" + t.checks + " steps" : "",
    t.repeat !== "Never" ? t.repeat : "",
  ]
    .filter(Boolean)
    .join(" · ");
  function done() {
    if (selecting) select();
    else if (!cancelled) finish();
  }
  return (
    <View style={{ borderTopColor: color.line, borderTopWidth: 1 }}>
      <Swipeable
        ref={swipe}
        enabled={!selecting && !cancelled}
        rightThreshold={56}
        renderRightActions={() => (
          <View
            style={{
              backgroundColor: color.ink,
              width: 104,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Type tone="bg">{t.done ? "Reopen" : "Complete"}</Type>
          </View>
        )}
        onSwipeableOpen={() => {
          swipe.current?.reset();
          done();
        }}
      >
        <View
          style={{
            flexDirection: "row",
            backgroundColor: color.bg,
            alignItems: "center",
            paddingVertical: 8,
          }}
        >
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked, disabled: cancelled && !selecting }}
            disabled={cancelled && !selecting}
            accessibilityLabel={t.title}
            onPress={done}
            style={{ width: 48, minHeight: 48, justifyContent: "center" }}
          >
            <Icon size={24} color={checked ? color.accent : color.sub} />
          </Pressable>
          <Pressable
            accessibilityRole="button"

            onLongPress={select}
            onPress={() =>
              selecting
                ? select()
                : editor("Task details", t.id, undefined, day)
            }
            style={{ flex: 1, minHeight: 48, gap: 4, justifyContent: "center" }}
          >
            <Type kind="button" tone={t.done || cancelled ? "sub" : "ink"}>
              {t.title}
            </Type>
            <Type
              kind="small"
              tone={
                t.priority === "Urgent" || t.priority === "High"
                  ? "accent"
                  : "sub"
              }
            >
              {t.done ? "Completed" : t.status} · {t.priority}
              {t.labels ? " · " + t.labels : ""}
            </Type>
            {!!meta && (
              <Type kind="small" tone="sub">
                {meta}
              </Type>
            )}
          </Pressable>
        </View>
      </Swipeable>
    </View>
  );
}
export function TaskDetails() {
  const { sql, act, editor, color } = useWork(),
    { target } = useSheet(),
    now = useClock();
  if (
    !target ||
    !sql.getFirstSync("SELECT id FROM task_details WHERE id=?", target)
  )
    return <Type>Task unavailable.</Type>;
  const t = task(sql, target),
    tracked = focusedTime(sql, "task", t.id, now),
    detail = readDraft(sql, t),
    eventId = /\ndayos-event:([^\n]+)$/.exec(detail.description)?.[1],
    cancelled = t.status === "Cancelled";
  return (
    <View style={{ gap: 10 }}>
      <Type kind="title">{t.title}</Type>
      <Type tone="sub">
        {t.done ? "Completed" : t.status} · {t.priority}
        {t.due ? " · " + t.due : ""}
      </Type>
      <Type kind="small">
        Tracked focus · {display(tracked)}
        {t.minutes ? " of " + t.minutes + " min" : ""}
      </Type>
      {!!t.minutes && (
        <Type kind="small" tone="sub">
          {estimateBalance(t.minutes, tracked, !!t.done)}
        </Type>
      )}
      {!t.done && !cancelled && <MoveTasks ids={[t.id]} />}
      {!!t.checks && <Progress total={t.checks} finished={t.checked} />}
      {!cancelled && (
        <Button
          label={t.done ? "Reopen" : "Complete"}
          onPress={() =>
            act(() => complete(sql, [t.id], !t.done, localDay(new Date())))
          }
        />
      )}
      {detail && (
        <View style={{ gap: 10, paddingVertical: 12 }}>
          {!!detail.description && (
            <Type>
              {detail.description.replace(/\ndayos-event:[^\n]+$/, "")}
            </Type>
          )}
          {eventId &&
            !!sql.getFirstSync("SELECT 1 FROM events WHERE id=?", eventId) && (
              <Button
                quiet
                label="Open linked event"
                onPress={() => editor("Event", eventId)}
              />
            )}
          {!!t.start && <Type kind="small">Start · {t.start}</Type>}
          {!!t.completed && (
            <Type kind="small">
              Completed · {localDay(new Date(t.completed))}
            </Type>
          )}
          {detail.steps.map((s) => (
            <Pressable
              key={s.id}
              disabled={!!t.done || cancelled}
              accessibilityRole="checkbox"
              accessibilityState={{
                checked: s.done,
                disabled: !!t.done || cancelled,
              }}
              onPress={() => act(() => setStep(sql, t.id, s.id, !s.done))}
              style={{
                flexDirection: "row",
                alignItems: "center",
                minHeight: 48,
                gap: 10,
              }}
            >
              {s.done ? (
                <CheckCircle2 color={color.accent} size={20} />
              ) : (
                <Circle color={color.sub} size={20} />
              )}
              <View style={{ flex: 1 }}>
                <Type tone={s.done ? "sub" : "ink"}>{s.title}</Type>
              </View>
            </Pressable>
          ))}
          {noteLabels(sql, { task: t.id }).map((n) => (
            <Button
              quiet
              key={n.id}
              label={"Note · " + n.body}
              onPress={() => editor("Note", n.id)}
            />
          ))}
          <Row>
            {!t.done && (
              <Button label="Edit task" onPress={() => editor("Task", t.id)} />
            )}
            <Button
              quiet
              label="Duplicate"
              onPress={() =>
                act(() => {
                  duplicate(sql, t.id, localDay(new Date()));
                  saved("Copy added to All tasks");
                })
              }
            />
            {cancelled && (
              <Button
                quiet
                label="Restore"
                onPress={() => act(() => changeStatus(sql, [t.id], "To do"))}
              />
            )}
          </Row>
          <Attachments id={t.id} />
        </View>
      )}
    </View>
  );
}
function TaskList({
  rows,
  day,
  manual = false,
  compact = false,
  review = false,
}: {
  rows: Task[];
  day: string;
  manual?: boolean;
  compact?: boolean;
  review?: boolean;
}) {
  const { sql, act, color } = useWork(),
    [selection, mark] = useState<string[]>([]),
    [undo, remember] = useState<string[]>([]),
    [limit, setLimit] = useState(compact ? 5 : 20);
  const visible = rows.slice(0, limit),
    keys = new Set(selection),
    picked = rows.filter((t) => keys.has(t.id)),
    ids = picked.map((t) => t.id);
  const selecting = ids.length > 0,
    eligible = rows.filter((t) => t.status !== "Cancelled");
  function finish(items: Task[], value: boolean) {
    const selected = items
      .filter((t) => !!t.done !== value && t.status !== "Cancelled")
      .map((t) => t.id);
    if (!selected.length) return;
    if (act(() => complete(sql, selected, value, localDay(new Date())))) {
      mark([]);
      saved(value ? "Completed" : "Reopened");
      remember(value ? selected : []);
    }
  }

  const movable =
    picked.length === 1 ? rows.findIndex((t) => t.id === ids[0]) : -1;
  function move(delta: number) {
    const dest = rows[movable + delta];
    if (dest && ids[0]) act(() => reorder(sql, ids[0]!, dest.id));
  }
  return (
    <View style={{ gap: 10 }}>
      {review && !selecting && !!visible.length && (
        <Link
          label={"Select " + visible.length + " shown"}
          press={() => mark(visible.map((t) => t.id))}
        />
      )}
      {!review && eligible.length > 0 && (
        <Progress
          total={eligible.length}
          finished={eligible.filter((t) => t.done).length}
        />
      )}
      {!rows.length && <Type tone="sub">No tasks in this view.</Type>}
      {!!undo.length && (
        <Row>
          <Type kind="small">{undo.length} completed</Type>
          <View style={{ flex: 1 }} />
          <Link
            label="Undo"
            press={() => {
              if (act(() => complete(sql, undo, false, day))) remember([]);
            }}
          />
        </Row>
      )}
      {selecting ? (
        <View style={{ gap: 8 }}>
          <Row>
            <Type kind="button">{ids.length} selected</Type>
            <View style={{ flex: 1 }} />
            <Link label="Clear" press={() => mark([])} />
          </Row>
          {picked.every((t) => !t.done && t.status !== "Cancelled") && (
            <MoveTasks ids={ids} clear={() => mark([])} />
          )}
          <Row>
            <Button
              quiet
              label="Select visible"
              onPress={() => mark(visible.map((t) => t.id))}
            />
            {picked.some((t) => !t.done && t.status !== "Cancelled") && (
              <Button label="Complete" onPress={() => finish(picked, true)} />
            )}
            {picked.some((t) => !!t.done) && (
              <Button label="Reopen" onPress={() => finish(picked, false)} />
            )}
            {picked.every((t) => !t.done) && (
              <>
                <Button
                  quiet
                  label="To do"
                  onPress={() => {
                    if (act(() => changeStatus(sql, ids, "To do"))) mark([]);
                  }}
                />
                <Button
                  quiet
                  label="Cancel tasks"
                  onPress={() =>
                    Alert.alert(
                      "Cancel selected tasks?",
                      "They remain available in Cancelled.",
                      [
                        { text: "Back", style: "cancel" },
                        {
                          text: "Cancel tasks",
                          style: "destructive",
                          onPress: () => {
                            if (act(() => changeStatus(sql, ids, "Cancelled")))
                              mark([]);
                          },
                        },
                      ],
                    )
                  }
                />
              </>
            )}
          </Row>
          {manual && movable >= 0 && (
            <Row>
              {[-1, 1].map((delta) => (
                <Pressable
                  key={delta}
                  disabled={!rows[movable + delta]}
                  accessibilityRole="button"
                  onPress={() => move(delta)}
                  style={{
                    minHeight: 48,
                    opacity: rows[movable + delta] ? 1 : 0.4,
                    flexDirection: "row",
                    alignItems: "center",
                  }}
                >
                  {delta < 0 ? (
                    <ChevronUp color={color.ink} />
                  ) : (
                    <ChevronDown color={color.ink} />
                  )}
                  <Type>{delta < 0 ? "Move up" : "Move down"}</Type>
                </Pressable>
              ))}
            </Row>
          )}
        </View>
      ) : (
        !compact &&
        !!rows.length && (
          <Type kind="small" tone="sub">
            Tap for details · Hold to select · Swipe left to toggle
          </Type>
        )
      )}
      {visible.map((t) => (
        <TaskRow
          key={t.id}
          item={t}
          day={day}
          selected={selecting ? ids.includes(t.id) : undefined}
          select={() =>
            mark(
              ids.includes(t.id)
                ? ids.filter((x) => x !== t.id)
                : [...ids, t.id],
            )
          }
          finish={() => finish([t], !t.done)}
        />
      ))}
      {rows.length > limit && (
        <Button quiet label="Show more" onPress={() => setLimit(limit + 20)} />
      )}
    </View>
  );
}
function MoveTasks({ ids, clear }: { ids: string[]; clear?: () => void }) {
  const { sql, act } = useWork();
  const [date, setDate] = useState<string | null>(null);
  function move(due: string) {
    let adjusted = "";
    if (
      act(() => {
        adjusted = movePlannedTasks(sql, ids, due);
      })
    ) {
      clear?.();
      setDate(null);
      saved(
        "Moved to " +
          due +
          (adjusted ? " · Past reminders moved to " + adjusted : ""),
      );
    }
  }
  return (
    <View style={{ gap: 6 }}>
      <Row>
        <Button
          quiet
          label="Move to today"
          onPress={() => move(localDay(new Date()))}
        />
        <Button
          quiet
          label="Tomorrow"
          onPress={() => move(plus(localDay(new Date()), 1))}
        />
      </Row>
      {date === null ? (
        <Link
          label="Choose another date"
          press={() => setDate(plus(localDay(new Date()), 7))}
        />
      ) : (
        <>
          <Field
            label="Move to · DD-MM-YYYY"
            value={date}
            onChangeText={setDate}
          />
          <Row>
            <Button label="Apply date" onPress={() => move(date)} />
            <Button quiet label="Cancel" onPress={() => setDate(null)} />
          </Row>
        </>
      )}
    </View>
  );
}
export function WeeklyReview() {
  const { sql } = useWork(),
    day = localDay(new Date(useClock()));
  const counts = reviewCounts(sql, day);
  const wrap = useSheet((s) => s.target === "wrap");
  const [view, set] = useState<
    "Wrap up" | "Overdue" | "Inbox" | "Upcoming" | "Today"
  >(() =>
    wrap
      ? "Wrap up"
      : counts.late
        ? "Overdue"
        : counts.inbox
          ? "Inbox"
          : counts.today
            ? "Today"
            : "Upcoming",
  );
  const rows = tasks(sql, day, {
    view,
    through: view === "Upcoming" ? plus(day, 7) : undefined,
  });
  return (
    <>
      <Choices
        values={["Wrap up", "Overdue", "Inbox", "Today", "Upcoming"] as const}
        value={view}
        set={set}
      />
      <Type kind="small" tone="sub">
        {counts.late} overdue · {counts.inbox} unscheduled · {counts.today} left
        today · {counts.next} next 7 days
      </Type>
      <Type kind="small" tone="sub">
        {view === "Wrap up"
          ? rows.length
            ? "Finish today’s work or select tasks to move to another day."
            : "All caught up through today."
          : "Hold to select tasks."}{" "}
        Moving a repeating task shifts its schedule. Late alerts move once and
        keep the usual time for future repeats.
      </Type>
      <TaskList
        review
        key={view + day}
        rows={rows.filter((t) => !t.done)}
        day={day}
      />
    </>
  );
}
export function TodayTasks({ day }: { day: string }) {
  const { sql, editor } = useWork(),
    rows = tasks(sql, day, { view: "Today" }),
    late = day === localDay(new Date()) ? overdueCount(sql, day) : 0;
  return (
    <View style={{ gap: 8 }}>
      <Row>
        <Type kind="section">
          {day === localDay(new Date())
            ? "To do"
            : new Date(day + "T12:00:00").toLocaleDateString("en-IN", {
                weekday: "short",
                day: "numeric",
                month: "short",
              })}
        </Type>
        <View style={{ flex: 1 }} />
        <Link
          label="+ Task"
          press={() => editor("Task", undefined, undefined, day)}
        />
      </Row>
      {!!late && (
        <Link
          label={late + " overdue · Review tasks"}
          press={() => editor("Weekly review")}
        />
      )}
      <TaskList compact rows={rows} day={day} />
    </View>
  );
}
export function ProjectList({
  open,
  detail,
}: {
  open?: (id: string) => void;
  detail?: string;
}) {
  const { sql, color, editor, p } = useWork(),
    now = useClock(),
    list = projects(sql).filter((p) => !detail || p.id === detail),
    day = localDay(new Date());
  return (
    <>
      <Row>
        <Type kind="section">Projects</Type>
        <View style={{ flex: 1 }} />
        <Link label="+ Project" press={() => editor("Project")} />
      </Row>
      {!list.length && (
        <Type tone="sub">
          Group related events, tasks, notes and transactions in a project.
        </Type>
      )}
      {list.map((project) => {
        const Icon = glyphs[project.icon],
          tint = color[shades[project.colour]],
          expanded = detail === project.id;
        const links = expanded ? projectDraft(sql, project) : null;
        return (
          <View
            key={project.id}
            style={{
              gap: 12,
              paddingVertical: 12,
              borderTopColor: color.line,
              borderTopWidth: 1,
            }}
          >
            <Pressable
              accessibilityRole="button"
              disabled={expanded}
              onPress={() => editor("Project details", project.id)}
              style={{ minHeight: 48, gap: 8 }}
            >
              <Row>
                <Icon color={tint} />
                <View style={{ flex: 1 }}>
                  <Type kind="section">{project.name}</Type>
                </View>
              </Row>
              <Type kind="small" tone="sub">
                {project.kind} · {project.status} · {project.priority}
                {project.deadline ? " · Due " + project.deadline : ""}
              </Type>
              <Progress
                total={project.total}
                finished={project.finished}
                tint={tint}
              />
            </Pressable>
            <Row>
              {open && (
                <Button label="View tasks" onPress={() => open(project.id)} />
              )}
              <Button
                quiet
                label="+ Task"
                onPress={() => editor("Task", undefined, project.id)}
              />
            </Row>
            {links && (
              <>
                <Type>
                  Focus ·{" "}
                  {display(focusedTime(sql, "project", project.id, now))}
                </Type>
                {!!project.description && <Type>{project.description}</Type>}
                <Type kind="section">Tasks</Type>
                <TaskList
                  compact
                  day={day}
                  rows={tasks(sql, day, { view: "All", project: project.id })}
                />
                <Row>
                  <Type kind="section">Calendar</Type>
                  <View style={{ flex: 1 }} />
                  <Link
                    label="+ Event"
                    press={() => editor("Event", undefined, project.id)}
                  />
                </Row>
                {sql
                  .getAllSync<{
                    id: string;
                    title: string;
                    start: string;
                    repeat_rule: string;
                  }>(
                    "SELECT id,title,start,repeat_rule FROM events WHERE project=? ORDER BY start",
                    project.id,
                  )
                  .map((e) => (
                    <Button
                      key={e.id}
                      label={
                        e.title +
                        " · " +
                        e.start +
                        (e.repeat_rule === "Never" ? "" : " · " + e.repeat_rule)
                      }
                      quiet
                      onPress={() => editor("Event", e.id)}
                    />
                  ))}
                {noteLabels(sql, { project: project.id }).map((n) => (
                  <Button
                    quiet
                    key={n.id}
                    label={"Note · " + n.body}
                    onPress={() => editor("Note", n.id)}
                  />
                ))}
                {sql
                  .getAllSync<{
                    id: string;
                    description: string;
                    kind: string;
                    amount: number;
                    day: string;
                  }>(
                    "SELECT l.* FROM ledger l JOIN project_ledger x ON x.entry=l.id WHERE x.project=? ORDER BY day DESC",
                    project.id,
                  )
                  .map((tx) => (
                    <Type key={tx.id} kind="small">
                      {tx.day} · {tx.description || tx.kind} ·{" "}
                      {money(p.currency, tx.amount)}
                    </Type>
                  ))}
                <Button
                  quiet
                  label="Edit project"
                  onPress={() => editor("Project", project.id)}
                />
              </>
            )}
          </View>
        );
      })}
    </>
  );
}
export function Planner({ onMenu }: { onMenu?: () => void } = {}) {
  const { sql, editor } = useWork(),
    [day, setDay] = useState(() => localDay(new Date())),
    [mode, choose] = useState("Agenda"),
    [picked, pick] = useState(""),
    [f, set] = useState<Filter>({ view: "Today" }),
    [filters, expand] = useState(false);
  useEffect(() => {
    const tick = () => setDay(localDay(new Date())),
      timer = setInterval(tick, 30000),
      sub = AppState.addEventListener("change", tick);
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  const projectMode = mode === "Projects",
    rows = mode !== "Tasks" ? [] : tasks(sql, day, f),
    options = projects(sql),
    selected = options.find((p) => p.id === f.project);
  const labels = filters
    ? sql
        .getAllSync<{ label: string }>(
          "SELECT DISTINCT label FROM task_labels ORDER BY label",
        )
        .map((r) => r.label)
    : [];
  function change(v: Partial<Filter>) {
    set({ ...f, ...v });
  }
  return (
    <Page tabs mobile key={mode}>
      <Header date={new Date()} onMenu={onMenu} planner wide />
      <TabsRow
        choices={["Agenda", "Calendar", "Tasks", "Projects"]}
        current={mode}
        choose={choose}
      />
      {mode === "Agenda" ? (
        <Agenda
          today={day}
          day={picked || day}
          select={(d) => pick(d === day ? "" : d)}
          go={choose}
        />
      ) : mode === "Calendar" ? (
        <Calendar
          today={day}
          initial={picked}
          onSelect={(date) => pick(date === day ? "" : date)}
        />
      ) : mode === "Alerts" ? (
        <Alerts />
      ) : projectMode ? (
        <ProjectList
          open={(id) => {
            set({ view: "All", project: id });
            choose("Tasks");
            expand(false);
          }}
        />
      ) : (
        <>
          <Link label="Weekly review" press={() => editor("Weekly review")} />
          <Row>
            <Type kind="section">
              {f.view === "All" ? "All tasks" : f.view}
            </Type>
            <View style={{ flex: 1 }} />
            <Link
              label="+ Task"
              press={() =>
                editor(
                  "Task",
                  undefined,
                  f.project,
                  f.view === "Inbox"
                    ? ""
                    : f.view === "Upcoming"
                      ? plus(day, 1)
                      : day,
                )
              }
            />
          </Row>
          <Row>
            {views
              .filter((x) => x !== f.view)
              .map((x) => (
                <Pressable
                  key={x}
                  accessibilityRole="button"
                  onPress={() => change({ view: x, status: undefined })}
                  style={{
                    minHeight: 48,
                    justifyContent: "center",
                    paddingHorizontal: 4,
                  }}
                >
                  <Type kind="small" tone="sub">
                    {x}
                  </Type>
                </Pressable>
              ))}
          </Row>
          <Row>
            <Link
              label={filters ? "Hide filters" : "Search & filter"}
              press={() => expand(!filters)}
            />
            <View style={{ flex: 1 }} />
            <Link
              label={f.manual ? "Date order" : "Reorder"}
              press={() => change({ manual: !f.manual })}
            />
          </Row>
          {f.manual && (
            <Type tone="sub" kind="small">
              Hold one task to move it up or down.
            </Type>
          )}
          {filters && (
            <>
              <Field
                label="Search tasks"
                value={f.search ?? ""}
                onChangeText={(search) => change({ search })}
              />
              <Type kind="small">Priority</Type>
              <Choices
                values={["Any", ...levels]}
                value={f.priority || "Any"}
                set={(v) => change({ priority: v === "Any" ? "" : v })}
              />
              {f.view === "All" && (
                <>
                  <Type kind="small">Status</Type>
                  <Choices
                    values={["Any", ...phases]}
                    value={f.status || "Any"}
                    set={(v) => change({ status: v === "Any" ? "" : v })}
                  />
                </>
              )}
              {!!labels.length && (
                <>
                  <Type kind="small">Labels</Type>
                  <Row>
                    {labels.map((l) => (
                      <Button
                        key={l}
                        label={l}
                        quiet={f.label !== l}
                        onPress={() =>
                          change({ label: f.label === l ? "" : l })
                        }
                      />
                    ))}
                  </Row>
                </>
              )}
              {!!options.length && (
                <>
                  <Type kind="small">Project</Type>
                  <Row>
                    {options.map((p) => (
                      <Button
                        key={p.id}
                        label={p.name}
                        quiet={f.project !== p.id}
                        onPress={() =>
                          change({ project: f.project === p.id ? "" : p.id })
                        }
                      />
                    ))}
                  </Row>
                </>
              )}
            </>
          )}
          {!!(f.search || f.priority || f.status || f.label || f.project) && (
            <Row>
              <View style={{ flex: 1 }}>
                <Type kind="small">
                  {[selected?.name, f.search, f.priority, f.status, f.label]
                    .filter(Boolean)
                    .join(" · ")}
                </Type>
              </View>
              <Link label="Clear filters" press={() => set({ view: f.view })} />
            </Row>
          )}
          <TaskList key={f.view} day={day} manual={f.manual} rows={rows} />
        </>
      )}
    </Page>
  );
}
