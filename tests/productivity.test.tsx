import type { SQLiteDatabase } from "expo-sqlite";
import { migrations } from "../src/core/migrations";
import {
  saveHabit,
  habitDay,
  habits,
  blankHabit,
  logHabit,
  changeHabit,
  timeline,
  scheduled,
  setAppearance,
} from "../src/core/habits";
import {
  active,
  focusedTime,
  estimateBalance,
  history,
  preferences,
  startFocus,
  control,
  recover,
  display,
  deadline,
  elapsed,
  nextMode,
  insights,
  FocusInput,
} from "../src/core/focus";
import { agenda } from "../src/core/calendar";
import { plus } from "../src/core/planning";
import { search } from "../src/core/search";
import { routineJobs, reconcile } from "../src/core/notices";
import { respond } from "../src/core/responses";
import { complete } from "../src/core/tasks";
import { Session, useSheet, localDay } from "../src/core/session";
import { render, fireEvent, screen } from "@testing-library/react-native";
import { Focus, Insights } from "../src/features/productivity/Focus";
import { HabitForm, Habits } from "../src/features/productivity/Habits";
import * as N from "expo-notifications";
jest.mock("../src/core/device", () => ({ reminders: async () => true }));
jest.mock("expo-haptics", () => ({ selectionAsync: async () => {} }));
jest.mock("expo-notifications", () => ({
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  SchedulableTriggerInputTypes: { DATE: "date" },
}));
jest.mock("expo-crypto", () => ({
  randomUUID: () => process.getBuiltinModule("node:crypto").randomUUID(),
}));

const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
let db: InstanceType<typeof DatabaseSync>;
const sql = {
  runSync: (q: string, ...p: (string | number | null)[]) =>
    db.prepare(q).run(...p),
  getAllSync: (q: string, ...p: string[]) => db.prepare(q).all(...p),
  getFirstSync: (q: string, ...p: string[]) => db.prepare(q).get(...p),
  withTransactionSync: (fn: () => void) => {
    db.exec("BEGIN");
    try {
      fn();
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  },
} as unknown as SQLiteDatabase;
const day = "2026-12-15";
const session = {
  c: { sql },
  p: { id: "p", currency: "INR" },
  wallets: [],
  refresh: jest.fn(),
} as unknown as NonNullable<React.ContextType<typeof Session>>;
beforeEach(() => {
  db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON;" + migrations.slice(0, 5).join("\n"));
  db.exec(`INSERT INTO profile VALUES('p',1,1,'Owner','INR','Light','[]',0);
INSERT INTO entries VALUES('n',1,2,'p','Note','Café sketches','2026-12-15',0);
INSERT INTO entries VALUES('t',1,2,'p','Task','Call studio','2026-12-15',0);
INSERT INTO projects VALUES('pr','Studio','','Freelance','','Normal','Clay','Folder','Active',1,2);
INSERT INTO task_notes VALUES('t','n');
INSERT INTO project_notes VALUES('pr','n');
INSERT INTO accounts VALUES('a',0,0,'p','Studio bank','Bank','INR',500,0);
INSERT INTO ledger VALUES('l',0,0,'Expense',350,'a',NULL,NULL,'Cash','2026-12-15','12:00','Studio lunch','');
`);
  db.exec(migrations.slice(5).join("\n"));
  useSheet.getState().show(null);
});
afterEach(() => db.close());
const now = new Date(day + "T10:00").getTime(),
  minute = 60000;
const reading = { ...blankHabit(day), name: "Read" };
const work: FocusInput = {
  mode: "Pomodoro",
  category: "Study",
  task: "t",
  project: "pr",
  alerts: 1,
};
function log(
  id: string,
  offset: number,
  action: "add" | "undo" | "finish" = "add",
) {
  const date = plus(day, offset);
  logHabit(sql, id, date, date, action);
}
test("custom Tue/Thu schedule skips gaps, waits for today, resets after a miss", () => {
  const id = saveHabit(
    sql,
    { ...reading, frequency: "Custom", weekdays: 2 | 8 },
    day,
  );
  log(id, 0);
  log(id, 2);
  expect(timeline(sql, id).streak(plus(day, 7)).current).toBe(2);
  expect(timeline(sql, id).streak(plus(day, 8)).current).toBe(0);
  log(id, 9);
  expect(timeline(sql, id).streak(plus(day, 9))).toEqual({
    current: 1,
    longest: 2,
    total: 3,
  });
  expect(() => log(id, 1)).toThrow();
});
test("weekly schedule preserves a streak across a year and respects the selected weekday", () => {
  const id = saveHabit(sql, { ...reading, frequency: "Weekly" }, day);
  for (const n of [0, 7, 14, 21]) log(id, n);
  expect(timeline(sql, id).streak(plus(day, 21)).current).toBe(4);
  expect(scheduled(sql, day, plus(day, 21))).toHaveLength(4);
  expect(() =>
    saveHabit(sql, { ...reading, frequency: "Weekly", weekdays: 3 }, day),
  ).toThrow();
});
test("partial counts, undo, target changes and calendar keep original logs", () => {
  const id = saveHabit(sql, { ...reading, target: 3 }, day);
  log(id, 0, "finish");
  log(id, 1);
  expect(timeline(sql, id).streak(plus(day, 1)).current).toBe(1);
  expect(timeline(sql, id).streak(plus(day, 2)).current).toBe(0);
  log(id, 1, "finish");
  log(id, 1, "undo");
  expect(timeline(sql, id).at(plus(day, 1)).amount).toBe(2);
  saveHabit(sql, { ...reading, target: 5 }, plus(day, 1), habits(sql)[0]);
  expect(
    timeline(sql, id)
      .range(day, plus(day, 2))
      .map((x) => x.target),
  ).toEqual([3, 3, 5]);
  expect(agenda(sql, day, day, "read")[0]?.detail).toContain("3/3");
  expect(search(sql, "read", "Habits")[0]?.id).toBe(id);
  expect(() => logHabit(sql, id, plus(day, 1), day, "add")).toThrow();
});
test("pause and archive stop schedules without rewriting history", () => {
  const id = saveHabit(sql, reading, day);
  log(id, 0);
  changeHabit(sql, habits(sql)[0]!, "Paused", plus(day, 1));
  expect(() => log(id, 2)).toThrow();
  changeHabit(sql, habits(sql)[0]!, "Active", plus(day, 20));
  log(id, 20);
  expect(timeline(sql, id).streak(plus(day, 20)).current).toBe(2);
  changeHabit(sql, habits(sql)[0]!, "Archived", plus(day, 21));
  expect(scheduled(sql, day, plus(day, 30))).toHaveLength(2);
  setAppearance(sql, "Ring");
  expect(preferences(sql).appearance).toBe("Ring");
});
test("invalid input and stale edits cannot overwrite habit state", () => {
  for (const patch of [
    { reminder: "25:00" },
    { target: 0 },
    { start: "2026-02-29" },
    { name: " " },
    { target: 2.5 },
  ])
    expect(() => saveHabit(sql, { ...reading, ...patch }, day)).toThrow();
  saveHabit(sql, reading, day);
  const h = habits(sql)[0]!;
  changeHabit(sql, h, "Paused", day);
  expect(() => saveHabit(sql, reading, day, h)).toThrow();
  expect(habits(sql)[0]?.status).toBe("Paused");
});
test("one running timer, durable pauses and exactly one recovered expiry", () => {
  const id = startFocus(sql, work, preferences(sql), now);
  expect(() => startFocus(sql, work, preferences(sql), now)).toThrow();
  control(sql, id, "Pause", now + 5 * minute);
  expect(elapsed(active(sql)!, now + 60 * minute)).toBe(5 * minute);
  expect(recover(sql, now + 60 * minute)).toBe(false);
  control(sql, id, "Resume", now + 60 * minute);
  expect(deadline(active(sql)!)).toBe(now + 80 * minute);
  expect(recover(sql, now + 200 * minute)).toBe(true);
  expect(recover(sql, now + 201 * minute)).toBe(false);
  expect(active(sql)).toBeFalsy();
  expect(history(sql)).toHaveLength(1);
  expect(history(sql)[0]).toMatchObject({
    elapsed: 25 * minute,
    ended: now + 80 * minute,
    taskName: "Call studio",
    projectName: "Studio",
  });
  expect(insights(sql, day, now + 200 * minute).study).toBe(25 * minute);
});
test("stopwatch splits local midnight and ignores paused time and duplicate actions", () => {
  const start = new Date(day + "T23:55").getTime();
  const id = startFocus(
    sql,
    { ...work, mode: "Stopwatch" },
    preferences(sql),
    start,
  );
  expect(deadline(active(sql)!)).toBeNull();
  expect(routineJobs(sql, start)).toEqual([]);
  control(sql, id, "Pause", start + 10 * minute);
  expect(control(sql, id, "Pause", start + 20 * minute)).toBe(false);
  control(sql, id, "Stop", start + 60 * minute);
  expect(insights(sql, plus(day, 1), start + 60 * minute).today.ms).toBe(
    5 * minute,
  );
  expect(history(sql)[0]?.elapsed).toBe(10 * minute);
  expect(display(3661000)).toBe("01:01:01");
});
test("four rounds suggest a long break and break time is excluded", () => {
  const settings = { ...preferences(sql), pomodoro: 2, short: 1, long: 3 };
  let time = now;
  for (let i = 1; i <= 4; i++) {
    startFocus(sql, work, settings, time);
    expect(active(sql)?.round).toBe(i);
    time += 2 * minute;
    recover(sql, time);
    const mode = nextMode(history(sql)[0]);
    expect(mode).toBe(i === 4 ? "Long break" : "Short break");
    startFocus(sql, { ...work, mode }, settings, time);
    time += 3 * minute;
    recover(sql, time);
    expect(nextMode(history(sql)[0])).toBe("Pomodoro");
  }
  expect(insights(sql, day, time).ms).toBe(8 * minute);
  expect(preferences(sql)).toMatchObject({ pomodoro: 2, short: 1, long: 3 });
});
test("invalid timer and link failures leave settings and sessions intact", () => {
  expect(() =>
    startFocus(sql, work, { ...preferences(sql), pomodoro: 0 }, now),
  ).toThrow();
  expect(() =>
    startFocus(
      sql,
      { ...work, project: "missing" },
      { ...preferences(sql), pomodoro: 33 },
      now,
    ),
  ).toThrow();
  expect(preferences(sql).pomodoro).toBe(25);
  expect(active(sql)).toBeFalsy();
});
test("calendar and countdown notifications are private and respond to progress", async () => {
  jest.clearAllMocks();
  const h = saveHabit(sql, { ...reading, reminder: "11:00" }, day);
  const id = startFocus(
    sql,
    { ...work, mode: "Countdown" },
    { ...preferences(sql), countdown: 8 },
    now,
  );
  const jobs = routineJobs(sql, now);
  expect(jobs[0]?.fire).toBe(now + 8 * minute);
  await reconcile(sql, "routine", jobs, true, now);
  const calls = jest
    .mocked(N.scheduleNotificationAsync)
    .mock.calls.map((c) => c[0]);
  expect(JSON.stringify(calls)).not.toContain("Call studio");
  expect(JSON.stringify(calls)).not.toContain("Read");
  expect(
    calls.some(
      (r) =>
        r.content.categoryIdentifier === "dayos_Habit" &&
        r.content.sound === "default",
    ),
  ).toBe(true);
  respond(sql, jobs[1]!.id, "open");
  expect(useSheet.getState()).toMatchObject({
    mode: "Habits",
    target: h,
    initialDay: day,
  });
  log(h, 0);
  control(sql, id, "Pause", now + minute);
  jest
    .mocked(N.getAllScheduledNotificationsAsync)
    .mockResolvedValueOnce(
      calls as Awaited<ReturnType<typeof N.getAllScheduledNotificationsAsync>>,
    );
  await reconcile(
    sql,
    "routine",
    routineJobs(sql, now + minute),
    true,
    now + minute,
  );
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(2);
});
test("weekly analytics count actual completions and scheduled goals", () => {
  const h = saveHabit(sql, reading, day);
  log(h, 0);
  complete(sql, ["t"], true, day);
  sql.runSync("UPDATE task_details SET completed=? WHERE id='t'", now);
  expect(insights(sql, plus(day, 1), now + 86400000)).toMatchObject({
    done: 1,
    scheduled: 2,
    completed: 1,
    tasks: { total: 1, done: 1, overdue: 0 },
  });
});
test("quick habit creation and one-tap logging use the existing session", async () => {
  const tree = await render(
    <Session.Provider value={session}>
      <HabitForm done={jest.fn()} />
    </Session.Provider>,
  );
  await fireEvent.changeText(
    screen.getByLabelText("Habit name"),
    "Morning walk",
  );
  await fireEvent.press(screen.getByText("Save habit"));
  await tree.unmount();
  await render(
    <Session.Provider value={session}>
      <Habits />
    </Session.Provider>,
  );
  await fireEvent.press(screen.getByLabelText("Log Morning walk"));
  expect(timeline(sql, habits(sql)[0]!.id).at(localDay(new Date())).done).toBe(
    true,
  );
});
test("focus and insights screens render saved activity", async () => {
  const tree = await render(
    <Session.Provider value={session}>
      <Focus />
    </Session.Provider>,
  );
  await fireEvent.press(screen.getByText("Stopwatch"));
  await fireEvent.press(screen.getByText("Start stopwatch"));
  expect(active(sql)?.mode).toBe("Stopwatch");
  await tree.unmount();
  await render(
    <Session.Provider value={session}>
      <Insights />
    </Session.Provider>,
  );
  expect(screen.getByText(/completed this week/)).toBeTruthy();
});
test("foreground recovery leaves a due native completion alert queued", async () => {
  jest.clearAllMocks();
  startFocus(sql, work, preferences(sql), now);
  const jobs = routineJobs(sql, now),
    end = jobs[0]!.fire;
  await reconcile(sql, "routine", jobs, true, now);
  expect(recover(sql, end)).toBe(true);
  for (const t of [end, end + 1000]) {
    jest
      .mocked(N.getAllScheduledNotificationsAsync)
      .mockResolvedValueOnce([{ identifier: jobs[0]!.id }] as Awaited<
        ReturnType<typeof N.getAllScheduledNotificationsAsync>
      >);
    await reconcile(sql, "routine", [], true, t);
  }
  expect(N.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
});
test("live stopwatch respects the local day even across daylight saving", () => {
  const start = new Date("2026-03-08T00:00").getTime(),
    end = new Date("2026-03-09T00:00").getTime();
  startFocus(sql, { ...work, mode: "Stopwatch" }, preferences(sql), start);
  expect(insights(sql, "2026-03-08", end + minute).today.ms).toBe(end - start);
});
test("project attribution snapshots the task, counts live time once and ignores breaks", () => {
  sql.runSync("UPDATE task_details SET project='pr' WHERE id='t'");
  const id = startFocus(sql, { ...work, project: null }, preferences(sql), now);
  expect(active(sql)?.project).toBe("pr");
  control(sql, id, "Pause", now + minute);
  control(sql, id, "Resume", now + 3 * minute);
  const end = now + 4 * minute;
  expect(focusedTime(sql, "task", "t", end)).toBe(2 * minute);
  control(sql, id, "Stop", end);
  sql.runSync("UPDATE task_details SET project=NULL WHERE id='t'");
  startFocus(sql, { ...work, mode: "Short break" }, preferences(sql), end);
  expect(active(sql)).toMatchObject({ task: null, project: null });
  recover(sql, end + 10 * minute);
  expect(focusedTime(sql, "task", "t")).toBe(2 * minute);
  expect(focusedTime(sql, "project", "pr")).toBe(2 * minute);
  expect(insights(sql, day, end + 10 * minute).today.ms).toBe(2 * minute);
  complete(sql, ["t"], true, day);
  expect(() =>
    startFocus(sql, work, preferences(sql), end + 11 * minute),
  ).toThrow("open task");
});
test("large focus lists page results without hiding later search matches", async () => {
  for (let i = 0; i < 25; i++)
    sql.runSync(
      "INSERT INTO entries VALUES(?,1,2,'p','Task',?,'2026-12-15',0)",
      "task" + i,
      "Review " + i,
    );
  await render(
    <Session.Provider value={session}>
      <Focus />
    </Session.Provider>,
  );
  await fireEvent.press(screen.getByText("Link a task or project"));
  expect(screen.getByText("Show more links")).toBeTruthy();
  await fireEvent.changeText(
    screen.getByLabelText("Find task or project"),
    "Review 24",
  );
  expect(screen.getByText("Task · Review 24")).toBeTruthy();
  expect(screen.queryByText("Show more links")).toBeNull();
});

test("daily list matches history across logged targets, custom days and pauses", () => {
  const id = saveHabit(sql, { ...reading, target: 3 }, day);
  log(id, 0);
  saveHabit(
    sql,
    { ...reading, target: 5, frequency: "Custom", weekdays: 8 },
    day,
    habits(sql)[0],
  );
  changeHabit(sql, habits(sql)[0]!, "Paused", plus(day, 3));
  for (const offset of [-1, 0, 1, 2, 3, 9]) {
    const date = plus(day, offset),
      expected = timeline(sql, id).at(date);
    expect(habitDay(sql, date)[0]).toMatchObject({
      ...expected,
      habit: { id },
    });
    expect(scheduled(sql, date, date)).toHaveLength(expected.target ? 1 : 0);
  }
});
test("new weekly habit follows the Agenda start date", async () => {
  await render(
    <Session.Provider value={session}>
      <HabitForm initialDay={day} done={jest.fn()} />
    </Session.Provider>,
  );
  await fireEvent.changeText(
    screen.getByLabelText("Habit name"),
    "Weekly walk",
  );
  await fireEvent.press(screen.getByText("Weekly"));
  await fireEvent.press(screen.getByText("Save habit"));
  expect(habits(sql)[0]).toMatchObject({
    start: day,
    weekdays: 2,
    frequency: "Weekly",
  });
});
test("estimated effort distinguishes unfinished time, early completion, overruns and missing estimates", () => {
  expect(estimateBalance(0, minute, false)).toBe("");
  expect(estimateBalance(10, 9 * minute, false)).toBe(
    "01:00 remaining in estimate",
  );
  expect(estimateBalance(10, 9 * minute, true)).toBe("01:00 under estimate");
  expect(estimateBalance(10, 10 * minute, true)).toBe("On estimate");
  expect(estimateBalance(10, 12 * minute, true)).toBe("02:00 over estimate");
});
test("weekly deltas exclude later weekdays and handle empty habit denominators", () => {
  const earlier = new Date(plus(day, -7) + "T10:00").getTime();
  for (const time of [earlier, earlier + 86400000]) {
    startFocus(sql, work, preferences(sql), time);
    recover(sql, time + 26 * minute);
  }
  complete(sql, ["t"], true, day);
  sql.runSync("UPDATE task_details SET completed=? WHERE id='t'", now);
  expect(insights(sql, day, now, "Sunday").change).toEqual({
    minutes: -25,
    tasks: 1,
    habitPoints: null,
  });
});
test("habit comparison uses each week's scheduled days as the denominator", () => {
  const start = plus(day, -8);
  const id = saveHabit(sql, { ...reading, start }, start);
  log(id, -8);
  log(id, -7);
  log(id, 0);
  expect(insights(sql, day, now).change.habitPoints).toBe(-50);
});
