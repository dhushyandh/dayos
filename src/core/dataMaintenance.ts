import type { SQLiteDatabase as DB } from "expo-sqlite";
import { randomUUID } from "expo-crypto";
import { local, saveLocal } from "./local";
import { dateValid, shift } from "./ledger";
import { days, nextDue, plus } from "./planning";
import { localDay } from "./session";
import { fresh, saveEvent } from "./calendar";

// Child tables precede their parents. Remove work extensions before deleting
// linked events/payments, then their activity history (work triggers remain on).
export const recordTables = [
  "history_reads",
  "notification_history",
  "notification_jobs",
  "budget_notices",
  "focus_segments",
  "focus_sessions",
  "habit_logs",
  "habit_rules",
  "habits",
  "payments",
  "contributions",
  "goals",
  "obligations",
  "budgets",
  "learning_resources",
  "work_files",
  "freelance_projects",
  "applications",
  "learning_goals",
  "events",
  "project_ledger",
  "work_history",
  "clients",
  "task_files",
  "note_files",
  "subtasks",
  "task_labels",
  "task_notes",
  "project_notes",
  "task_details",
  "note_details",
  "entries",
  "projects",
  "ledger",
  "categories",
  "accounts",
  "journal_entries",
  "recent_searches",
] as const;

// Reminder history and recent searches don't make an otherwise empty
// workspace unsafe to seed. Everything else is treated as user content.
const contentTables = recordTables.filter(
  (t) =>
    ![
      "history_reads",
      "notification_history",
      "notification_jobs",
      "recent_searches",
    ].includes(t),
);
export function hasWorkspaceData(sql: DB) {
  return contentTables.some(
    (t) => !!sql.getFirstSync("SELECT 1 FROM " + t + " LIMIT 1"),
  );
}

export function clearWorkspace(sql: DB) {
  sql.withTransactionSync(() => {
    for (const t of recordTables) sql.execSync("DELETE FROM " + t);
    const prefs = local(sql);
    saveLocal(sql, { ...prefs, account: "", walletColors: undefined });
    // Preserve profile, avatars, local preferences, lock policy, backup
    // files/history, journal lock and encryption keys. FTS delete triggers
    // remove the search index entries as part of the same transaction.
    if (sql.getFirstSync("PRAGMA foreign_key_check"))
      throw Error("Data integrity check failed");
  });
}

type Value = string | number | null;
type Table = (typeof recordTables)[number];
function insert(sql: DB, table: Table, row: Record<string, Value>) {
  // All table/column names here are authored in this module; no user input
  // becomes SQL. All values use bound parameters.
  const keys = Object.keys(row);
  sql.runSync(
    "INSERT INTO " +
      table +
      "(" +
      keys.join(",") +
      ") VALUES(" +
      keys.map(() => "?").join(",") +
      ")",
    ...Object.values(row),
  );
}

// Opt-in testing dataset. These are normal, editable local records, not a
// substitute for real data or a remote mock. All dates follow the device.
export function addSampleData(sql: DB, now = Date.now()) {
  const today = localDay(new Date(now));
  if (!dateValid(today) || today < "1901-01-01" || today > "2198-12-31")
    throw Error("Check the device date.");
  const day = (offset: number) => plus(today, offset);
  const instant = (d: string, hour = "12:00") =>
    new Date(d + "T" + hour).getTime();
  const prior = (offset: number) => Math.min(now, instant(day(offset)));
  const stamp = (at = now) => ({ id: randomUUID(), created: at, updated: at });
  const label = (title: string) => "Sample · " + title;
  const add = (table: Table, row: Record<string, Value>) =>
    insert(sql, table, row);
  sql.withTransactionSync(() => {
    const owner = sql.getFirstSync<{ id: string; currency: string }>(
      "SELECT id,currency FROM profile",
    );
    if (!owner) throw Error("Complete onboarding first.");
    if (hasWorkspaceData(sql))
      throw Error("Sample data requires an empty workspace.");
    // INR values are rupee amounts; other supported currencies use smaller
    // illustrative values. All persisted amounts are exact integer minor units.
    const unit = (value: number) =>
      value * (owner.currency === "INR" ? 100 : 2);
    const account = (name: string, kind: string, opening: number) => {
      const row = stamp(prior(-70));
      add("accounts", {
        ...row,
        profile: owner.id,
        name: label(name),
        kind,
        currency: owner.currency,
        opening: unit(opening),
        archived: 0,
      });
      return row.id;
    };
    const bank = account("Everyday bank", "Bank", 42000);
    const cash = account("Cash", "Cash", 7500);
    const wallet = account("Digital wallet", "Wallet", 4500);
    const savings = account("Savings", "Bank", 45000);
    const category = (name: string) => {
      const row = stamp(prior(-70));
      add("categories", { ...row, name: label(name) });
      return row.id;
    };
    const food = category("Food & groceries"),
      transport = category("Transport"),
      bills = category("Bills"),
      shopping = category("Shopping"),
      education = category("Learning"),
      income = category("Income");
    function ledger(
      kind: string,
      value: number,
      description: string,
      offset: number,
      account = bank,
      category: string | null = null,
      destination: string | null = null,
    ) {
      const row = stamp(prior(offset));
      add("ledger", {
        ...row,
        kind,
        amount: unit(value),
        account,
        destination,
        category,
        method: account === cash ? "Cash" : "UPI",
        day: day(offset),
        time: "12:00",
        description: label(description),
        tags: "sample",
      });
      return row.id;
    }
    // Recent daily purchases plus previous-month activity for charts/calendar.
    const expenses = [
      [food, "Groceries", 480],
      [transport, "Commute", 135],
      [food, "Lunch", 210],
      [shopping, "Household supplies", 820],
      [education, "Course material", 399],
      [food, "Coffee", 95],
    ] as const;
    for (let i = 0; i < 65; i += 2) {
      const [cat, name, cost] = expenses[(i / 2) % expenses.length]!;
      ledger(
        "Expense",
        cost + (i % 5) * 35,
        name,
        -i,
        i % 6 === 0 ? cash : i % 4 === 0 ? wallet : bank,
        cat,
      );
    }
    ledger(
      "Income",
      28000,
      "Monthly income",
      days(today, today.slice(0, 7) + "-01"),
      bank,
      income,
    );
    ledger(
      "Income",
      28000,
      "Previous income",
      days(today, shift(today.slice(0, 7), -1) + "-01"),
      bank,
      income,
    );
    ledger("Refund", 150, "Returned item", -3, bank, shopping);
    ledger("Transfer", 2500, "Wallet top-up", -1, bank, null, wallet);
    ledger("Transfer", 5000, "Reserve transfer", -8, bank, null, savings);
    ledger("Adjustment", 100, "Cash correction", -4, cash);
    for (const month of [today.slice(0, 7), shift(today.slice(0, 7), -1)]) {
      for (const [cat, amount] of [
        [null, 12000],
        [food, 3500],
        [transport, 1800],
      ] as const) {
        add("budgets", {
          ...stamp(),
          month,
          category: cat,
          amount: unit(amount),
          starts: null,
          ends: null,
          alerts: 0,
        });
      }
    }
    for (const [name, target, saved, due, icon, colour] of [
      ["Emergency fund", 30000, 12500, 90, "Reserve", "Sage"],
      ["New laptop", 55000, 9800, 120, "Study", "Clay"],
      ["Weekend trip", 8000, 4000, 42, "Travel", "Sky"],
    ] as const) {
      const row = stamp(prior(-28));
      add("goals", {
        ...row,
        name: label(name),
        account: savings,
        target: unit(target),
        due: day(due),
        priority: "Normal",
        notes: "Fictional testing goal.",
        icon,
        colour,
        reminder: 0,
        started: day(-28),
      });
      const a = Math.floor(saved / 2);
      for (const [value, offset] of [
        [a, -20],
        [saved - a, -3],
      ]) {
        add("contributions", {
          ...stamp(prior(offset!)),
          goal: row.id,
          amount: unit(value!),
          day: day(offset!),
        });
      }
    }
    const obligation = (
      name: string,
      kind: string,
      value: number,
      offset: number,
      cycle: string,
      cat: string | null,
    ) => {
      const row = stamp(prior(-30));
      add("obligations", {
        ...row,
        name: label(name),
        kind,
        account: bank,
        category: cat,
        amount: unit(value),
        cycle,
        anchor: day(offset),
        due: day(offset),
        state: "Active",
        automatic: 0,
        reminder: 0,
      });
      return row.id;
    };
    obligation("Internet plan", "Bill", 799, 6, "Monthly", bills);
    obligation("Music membership", "Subscription", 149, 9, "Monthly", bills);
    obligation("Borrowed from friend", "Borrowed", 3500, 15, "Once", null);
    obligation("Lent to friend", "Lent", 1800, 22, "Once", null);
    const paidPlan = obligation(
      "Mobile plan",
      "Bill",
      299,
      -5,
      "Monthly",
      bills,
    );
    const paidEntry = ledger("Expense", 299, "Mobile plan", -5, bank, bills);
    add("payments", {
      ...stamp(prior(-5)),
      obligation: paidPlan,
      occurrence: day(-5),
      ledger_id: paidEntry,
    });
    sql.runSync(
      "UPDATE obligations SET due=? WHERE id=?",
      nextDue(day(-5), "Monthly", day(-5)),
      paidPlan,
    );

    const project = (
      name: string,
      kind: string,
      due: number,
      colour: string,
      icon: string,
    ) => {
      const row = stamp(prior(-20));
      add("projects", {
        ...row,
        name: label(name),
        kind,
        deadline: day(due),
        description: "Fictional project for testing linked workflows.",
        priority: "High",
        colour,
        icon,
        status: "Active",
      });
      return row.id;
    };
    const personal = project("Personal reset", "Personal", 14, "Sage", "Home");
    const freelance = project(
      "Brand website",
      "Freelance",
      10,
      "Clay",
      "Briefcase",
    );
    const learning = project(
      "TypeScript learning",
      "Education",
      35,
      "Sky",
      "Book",
    );
    const career = project(
      "Developer applications",
      "Work",
      20,
      "Lavender",
      "Briefcase",
    );
    const client = randomUUID();
    add("clients", {
      id: client,
      name: label("Studio North"),
      business: "Fictional design studio",
      phone: "",
      email: "",
      notes: "Demo client; not a real contact.",
      status: "Active",
      updated: now,
    });
    add("freelance_projects", {
      project: freelance,
      client,
      quote: unit(18000),
      start: day(-14),
      terms: "Sample milestones: 50% advance, 50% on delivery.",
    });
    add("work_history", {
      project: freelance,
      action: "Sample project created",
      at: prior(-14),
    });
    add("project_ledger", {
      project: freelance,
      entry: ledger("Income", 9000, "Project advance", -7, bank, income),
    });
    add("project_ledger", {
      project: freelance,
      entry: ledger("Expense", 750, "Design assets", -4, bank, education),
    });
    add("applications", {
      project: career,
      company: label("Example Software"),
      role: "Junior Developer",
      applied: day(-5),
      url: "",
      contact: "",
      salary: "",
      notes: "Fictional interview process.",
      stage: "Interview",
    });
    add("learning_goals", {
      project: learning,
      skill: "TypeScript",
      roadmap: "Types → generics → validation → project",
      topics: "Type narrowing, generics, testing",
    });
    add("learning_resources", {
      id: randomUUID(),
      project: learning,
      title: "TypeScript handbook",
      url: "https://www.typescriptlang.org/docs/",
    });

    const note = (
      title: string,
      body: string,
      folder: string,
      offset: number,
      pinned = 0,
    ) => {
      const row = stamp(prior(offset));
      add("entries", {
        ...row,
        profile: owner.id,
        kind: "Note",
        body,
        day: day(offset),
        done: 0,
      });
      // The original migration trigger creates the details row.
      sql.runSync(
        "UPDATE note_details SET title=?,folder=?,tags='sample, testing',pinned=?,favourite=? WHERE id=?",
        label(title),
        folder,
        pinned,
        pinned,
        row.id,
      );
      return row.id;
    };
    const meeting = note(
      "Project meeting notes",
      "## Demo discussion\n- [x] Confirm scope\n- [ ] Share timeline\n- [ ] Review first draft",
      "Sample Work",
      -2,
      1,
    );
    const study = note(
      "Learning checklist",
      "## TypeScript\n- [x] Type narrowing\n- [ ] Generics\n- [ ] Build a typed API",
      "Sample Learning",
      -1,
    );
    note(
      "Weekly reflection",
      "Review spending, focus time and priorities. Fictional example.",
      "Sample Personal",
      0,
    );
    const oldNote = note(
      "Archived idea",
      "A saved fictional idea for later.",
      "Sample Personal",
      -12,
    );
    sql.runSync("UPDATE note_details SET archived=1 WHERE id=?", oldNote);
    add("project_notes", { project: freelance, note: meeting });
    add("project_notes", { project: learning, note: study });
    add("note_files", {
      id: randomUUID(),
      note: meeting,
      name: "sample.txt",
      mime: "text/plain",
      content: "U2FtcGxlIERheU9TIGF0dGFjaG1lbnQu",
      created: now,
    });

    let taskOrder = 0;
    const task = (
      name: string,
      project: string | null,
      offset: number | null,
      priority: string,
      done = 0,
      status = "To do",
      repeat = "Never",
    ) => {
      const row = stamp(prior(-14));
      const due = offset === null ? "" : day(offset);
      add("entries", {
        ...row,
        profile: owner.id,
        kind: "Task",
        body: label(name),
        day: due,
        done,
      });
      sql.runSync(
        "UPDATE task_details SET description=?,status=?,priority=?,due=?,minutes=?,project=?,repeat_rule=?,anchor=?,position=?,completed=? WHERE id=?",
        "Fictional task for testing.",
        offset === null ? "Inbox" : status,
        priority,
        due,
        30,
        project,
        repeat,
        repeat === "Never" ? "" : due,
        ++taskOrder,
        done ? prior(offset ?? 0) : null,
        row.id,
      );
      add("task_labels", { task: row.id, label: "sample" });
      return row.id;
    };
    const design = task(
      "Review website draft",
      freelance,
      0,
      "High",
      0,
      "In progress",
    );
    for (const [i, title] of [
      "Review homepage",
      "Check mobile layout",
      "Send feedback",
    ].entries())
      add("subtasks", {
        ...stamp(),
        task: design,
        title,
        done: i === 0 ? 1 : 0,
        position: i + 1,
      });
    add("task_notes", { task: design, note: meeting });
    add("task_files", {
      id: randomUUID(),
      task: design,
      name: "sample-review.txt",
      mime: "text/plain",
      content: "U2FtcGxlIERheU9TIGF0dGFjaG1lbnQu",
      created: now,
    });
    add("work_files", {
      id: randomUUID(),
      project: freelance,
      name: "sample-brief.txt",
      mime: "text/plain",
      content: "U2FtcGxlIERheU9TIGF0dGFjaG1lbnQu",
      created: now,
    });
    const learn = task("Practice TypeScript generics", learning, 0, "Normal");
    add("task_notes", { task: learn, note: study });
    task("Plan tomorrow", personal, 0, "Low");
    task("Submit application", career, -2, "Urgent");
    task("Review expenses", personal, 1, "Normal", 0, "To do", "Weekly");
    task("Prepare interview answers", career, 3, "High");
    task("Organize reading list", learning, null, "Low");
    task("Draft project brief", freelance, -3, "High", 1);
    task("Complete practice module", learning, -1, "Normal", 1);
    task("Morning review", personal, 0, "Normal", 1);

    for (const [title, offset, start, end, category, project, colour] of [
      ["Weekly planning", 0, "09:00", "09:30", "Time block", personal, "Sage"],
      ["Design review", 0, "14:00", "15:00", "Meeting", freelance, "Clay"],
      ["Study session", 1, "10:00", "11:30", "Time block", learning, "Sky"],
      ["Interview", 3, "11:00", "12:00", "Interview", career, "Lavender"],
      ["Project delivery", 10, "", "", "Event", freelance, "Clay"],
    ] as const) {
      saveEvent(sql, {
        ...fresh(day(offset)),
        title: label(title),
        description: "Fictional scheduled event.",
        project,
        category,
        colour,
        starts: start,
        ends: end,
        offsets: [],
      });
    }
    for (const [name, icon, colour, target] of [
      ["Drink water", "Water", "Sky", 8],
      ["Read", "Book", "Sage", 1],
      ["Walk", "Walk", "Clay", 1],
      ["Journal", "Leaf", "Lavender", 1],
    ] as const) {
      const row = stamp(prior(-13));
      add("habits", {
        ...row,
        name: label(name),
        description: "Fictional daily habit.",
        icon,
        colour,
        frequency: "Daily",
        weekdays: 127,
        target,
        reminder: "",
        start: day(-13),
        status: "Active",
      });
      add("habit_rules", { habit: row.id, day: day(-13), mask: 127, target });
      for (let offset = -13; offset <= 0; offset++) {
        if (offset === -8 || (offset === 0 && name === "Journal")) continue;
        add("habit_logs", {
          habit: row.id,
          day: day(offset),
          target,
          amount: offset === 0 && target > 1 ? 3 : target,
          updated: prior(offset),
        });
      }
    }
    for (let offset = -6; offset <= 0; offset += 2) {
      add("journal_entries", {
        ...stamp(prior(offset)),
        day: day(offset),
        mood: "Good",
        highlights: "Sample: made progress on a project.",
        gratitude: "Sample: time for learning.",
        achievements: "Sample: completed a planned activity.",
        reflection: "Fictional journal entry.",
      });
    }
    // Finished sessions only: no running timer, no notification or background
    // posting is created automatically by loading the example.
    for (let offset = -7; offset <= -1; offset++) {
      const duration = (offset % 2 === 0 ? 25 : 45) * 60000;
      const started = instant(day(offset), "10:00");
      const id = randomUUID(),
        isStudy = offset % 2 === 0;
      add("focus_sessions", {
        id,
        mode: isStudy ? "Pomodoro" : "Countdown",
        category: isStudy ? "Study" : "Work",
        task: isStudy ? learn : design,
        project: isStudy ? learning : freelance,
        duration,
        elapsed: duration,
        started,
        running: null,
        ended: started + duration,
        alerts: 0,
        round: isStudy ? 1 : 0,
      });
      add("focus_segments", {
        id: randomUUID(),
        session: id,
        start: started,
        finish: started + duration,
      });
    }
    if (sql.getFirstSync("PRAGMA foreign_key_check"))
      throw Error("Sample data integrity check failed");
  });
}
