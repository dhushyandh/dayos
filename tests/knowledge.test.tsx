import type { SQLiteDatabase } from "expo-sqlite";
import { migrations } from "../src/core/migrations";
import {
  newNote,
  changePreview,
  noteLabels,
  readNote,
  saveNote,
  notebook,
  moveNote,
  attachNote,
  toggleReference,
  references,
  saveJournal,
  journal,
  journalLock,
  review,
  organise,
} from "../src/core/notes";
import { search, remember, recent, transaction } from "../src/core/search";
import { lines, spans, toggleLine, exportText } from "../src/core/markdown";
import { blank, saveTask, task, complete, tasks } from "../src/core/tasks";
import { fresh, saveEvent } from "../src/core/calendar";
import { Session, useSheet } from "../src/core/session";
import { render, fireEvent, screen } from "@testing-library/react-native";
import { NoteEditor, JournalEditor } from "../src/features/notes/Editor";
import { Notes, Search } from "../src/features/notes/Workspace";
import { verify } from "../src/core/device";
jest.mock("../src/core/device", () => ({ verify: jest.fn() }));
jest.mock("expo-router", () => ({ useFocusEffect: jest.fn() }));
jest.mock("expo-file-system/legacy", () => ({ StorageAccessFramework: {} }));
jest.mock("expo-document-picker", () => ({}));
jest.mock("expo-file-system", () => ({}));
jest.mock("expo-haptics", () => ({ selectionAsync: async () => {} }));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: jest.requireActual("react-native").View,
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
test("legacy links and attachments survive trash and archive while hidden from search", () => {
  const n = readNote(sql, "n")!;
  expect(n.body).toBe("Café sketches");
  attachNote(sql, n.id, "drawing.txt", "text/plain", "hello");
  moveNote(sql, n, "Archive");
  expect(notebook(sql, "All")).toHaveLength(0);
  const archived = notebook(sql, "Archive")[0]!;
  moveNote(sql, archived, "Trash");
  expect(search(sql, "sketch")).toEqual([]);
  expect(() => attachNote(sql, "n", "x", "text/plain", "y")).toThrow();
  moveNote(sql, notebook(sql, "Trash")[0]!, "Restore");
  expect(notebook(sql, "Archive")).toHaveLength(1);
  expect(references(sql, "n", "task")[0]?.linked).toBe(1);
  expect(references(sql, "n", "project")[0]?.linked).toBe(1);
  expect(search(sql, "drawing")).toHaveLength(1);
  expect(sql.getAllSync("PRAGMA foreign_key_check")).toEqual([]);
});
test("title-only notes, normalized tags, pinning and stale update prevention", () => {
  const d = saveNote(sql, "p", {
    ...newNote(day),
    title: "Ideas",
    tags: "Work, #work, art",
    folder: " Studio ",
    pinned: 1,
    favourite: 1,
  });
  expect(readNote(sql, d.id)?.body).toBe("");
  expect(organise(sql)).toEqual({ tags: ["art", "work"], folders: ["Studio"] });
  expect(notebook(sql, "Favourites", "", "studio", "art")[0]?.id).toBe(d.id);
  expect(notebook(sql, "Pinned", "", "", "ar")).toHaveLength(0);
  saveNote(sql, "p", { ...d, body: "Final draft" });
  expect(() => saveNote(sql, "p", { ...d, body: "Old draft" })).toThrow();
  expect(readNote(sql, d.id)?.body).toBe("Final draft");
  expect(() => attachNote(sql, d.id, "x", "text/html", "x")).toThrow();
});
test("FTS follows edits, supports prefixes and accents, and treats operators as data", () => {
  expect(search(sql, "cafe")[0]?.id).toBe("n");
  saveNote(sql, "p", { ...readNote(sql, "n")!, body: "Portable bookshelf" });
  expect(search(sql, "cafe")).toEqual([]);
  expect(search(sql, "booksh portable")[0]?.id).toBe("n");
  expect(search(sql, "' OR 1=1 --")).toEqual([]);
  expect(search(sql, '") * OR ":"')).toEqual([]);
});
test("live cross-module search groups records and respects category filters", () => {
  const id = saveEvent(sql, { ...fresh(day), title: "Studio tour" });
  sql.runSync(
    "INSERT INTO notification_jobs(id,scope,kind,record,day,fire,state,revision) VALUES('alarm','calendar','Event',?,?,1,'Scheduled','')",
    id,
    day,
  );
  expect(search(sql, "studio").map((r) => r.kind)).toEqual([
    "Task",
    "Project",
    "Event",
    "Account",
    "Transaction",
    "Reminder",
  ]);
  expect(search(sql, "tour", "Event")[0]?.id).toBe(id);
  expect(transaction(sql, "l")?.source).toBe("Studio bank");
  expect(search(sql, "studio", "Note")).toHaveLength(0);
});
test("a manual link protects a generated occurrence during undo", () => {
  const id = saveTask(
    sql,
    "p",
    { ...blank(day), title: "Review", repeat: "Daily" },
    day,
  );
  complete(sql, [id], true, day);
  const next = tasks(sql, day, { view: "Upcoming" })[0]!;
  toggleReference(sql, "n", "task", next.id);
  expect(task(sql, next.id).pristine).toBe(0);
  expect(() => complete(sql, [id], false, day)).toThrow();
  toggleReference(sql, "n", "task", next.id);
  expect(
    references(sql, "n", "task").find((t) => t.id === next.id)?.linked,
  ).toBe(0);
});
test("journal lock removes recent terms and blocks direct and grouped search", () => {
  saveJournal(sql, {
    ...journal(sql, day),
    reflection: "Private sunset",
    mood: "Good",
  });
  expect(search(sql, "sunset")[0]?.kind).toBe("Journal");
  remember(sql, "studio");
  expect(recent(sql)).toEqual(["studio"]);
  journalLock(sql, true);
  remember(sql, "sunset");
  expect(recent(sql)).toEqual([]);
  expect(search(sql, "sunset", "Journal")).toEqual([]);
  expect(search(sql, "sunset")).toEqual([]);
  expect(notebook(sql, "All", "sunset")).toEqual([]);
  expect(review(sql, day, false, "sunset", "Good").rows).toHaveLength(1);
});
test("daily revision check and weekly/monthly review across year boundary", () => {
  const draft = journal(sql, "2026-12-31");
  const saved = saveJournal(sql, {
    ...draft,
    gratitude: "Family",
    mood: "Great",
  });
  saveJournal(sql, { ...saved, highlights: "Dinner" });
  expect(() => saveJournal(sql, { ...saved, mood: "Low" })).toThrow();
  saveJournal(sql, { ...journal(sql, "2027-01-01"), mood: "Great" });
  expect(review(sql, "2026-12-31", true).counts).toEqual([
    { m: "Great", count: 2 },
  ]);
  expect(review(sql, "2026-12-31", false).rows).toHaveLength(1);
});
test("Markdown tasks, fenced code, safe web links and plain text export", () => {
  const body =
    "# Read\n- [ ] Try **bold**\n```\n- [ ] code\n```\n> *Quote*\n[Site](https://example.org)";
  expect(lines(body)[3]?.type).toBe("code");
  expect(toggleLine(body, 1)).toContain("- [x]");
  expect(spans("[open](javascript:alert)").some((s) => !!s.href)).toBe(false);
  expect(exportText({ title: "Today", body }, true)).toBe("# Today\n\n" + body);
  expect(exportText({ title: "", body }, false)).toContain(
    "Site (https://example.org)",
  );
});
test("note edits and preview checklist changes persist before the sheet closes", () => {
  useSheet.getState().editor("Note", "n");
  const tree = render(
    <Session.Provider value={session}>
      <NoteEditor dirty={{ current: false }} done={jest.fn()} />
    </Session.Provider>,
  );
  fireEvent.changeText(screen.getByLabelText("Note · Markdown"), "- [ ] Read");
  fireEvent.press(screen.getByText("Preview"));
  fireEvent.press(screen.getByRole("checkbox"));
  tree.unmount();
  expect(readNote(sql, "n")?.body).toBe("- [x] Read");
});
test("locked journal quick add cannot expose entry text until authentication", async () => {
  saveJournal(sql, { ...journal(sql, day), reflection: "hidden reflection" });
  journalLock(sql, true);
  useSheet.getState().editor("Journal", undefined, undefined, day);
  jest.mocked(verify).mockResolvedValueOnce(true);
  render(
    <Session.Provider value={session}>
      <JournalEditor dirty={{ current: false }} done={jest.fn()} />
    </Session.Provider>,
  );
  expect(screen.queryByDisplayValue("hidden reflection")).toBeNull();
  fireEvent.press(screen.getByText("Unlock journal"));
  expect(await screen.findByDisplayValue("hidden reflection")).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText("Gratitude"), "Friends");
  expect(journal(sql, day).gratitude).toBe("Friends");
});
test("notes screen can open an existing result through universal search", () => {
  render(
    <Session.Provider value={session}>
      <Notes />
    </Session.Provider>,
  );
  fireEvent.press(screen.getByLabelText("Search"));
  expect(useSheet.getState().mode).toBe("Search");
  screen.unmount();
  render(
    <Session.Provider value={session}>
      <Search sheet />
    </Session.Provider>,
  );
  fireEvent.changeText(screen.getByLabelText("Search all records"), "sketch");
  fireEvent.press(screen.getByText(/Café sketches/));
  expect(useSheet.getState().target).toBe("n");
});
test("a new quick note autosaves into a single row, including details and empty text", () => {
  useSheet.getState().show("Note");
  render(
    <Session.Provider value={session}>
      <NoteEditor dirty={{ current: false }} done={jest.fn()} />
    </Session.Provider>,
  );
  fireEvent.changeText(screen.getByLabelText("Title"), "Meeting");
  fireEvent.changeText(screen.getByLabelText("Note · Markdown"), "To discuss");
  fireEvent.press(screen.getByText("Details"));
  fireEvent.changeText(
    screen.getByLabelText("Tags · comma separated"),
    "Team, team",
  );
  fireEvent.press(screen.getByText("Pin"));
  const [n] = notebook(sql, "Pinned");
  expect(notebook(sql, "All")).toHaveLength(2);
  expect(n).toMatchObject({
    title: "Meeting",
    tags: "team",
    body: "To discuss",
  });
  fireEvent.press(screen.getByText("Write"));
  fireEvent.changeText(screen.getByLabelText("Note · Markdown"), "");
  expect(readNote(sql, n!.id)?.body).toBe("");
  expect(search(sql, "discuss")).toEqual([]);
});
test("a rejected save marks the draft unsaved and leaves the database intact", () => {
  useSheet.getState().editor("Note", "n");
  const dirty = { current: false };
  render(
    <Session.Provider value={session}>
      <NoteEditor dirty={dirty} done={jest.fn()} />
    </Session.Provider>,
  );
  saveNote(sql, "p", { ...readNote(sql, "n")!, title: "A later edit" });
  fireEvent.changeText(screen.getByLabelText("Title"), "Other");
  expect(dirty.current).toBe(true);
  expect(screen.getByText(/Unsaved/)).toBeTruthy();
  expect(readNote(sql, "n")?.title).toBe("A later edit");
});
test("trash filter restores a note in the workspace", () => {
  moveNote(sql, readNote(sql, "n")!, "Trash");
  render(
    <Session.Provider value={session}>
      <Notes />
    </Session.Provider>,
  );
  fireEvent.press(screen.getByLabelText("Filter & sort"));
  fireEvent.press(screen.getByText("Trash"));
  fireEvent.press(screen.getByText("Restore"));
  expect(readNote(sql, "n")?.trashed).toBeNull();
});
test("Today reads only the selected day while linked archives remain accessible", () => {
  db.exec(`WITH RECURSIVE seq(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM seq WHERE i<4999)
 INSERT INTO entries SELECT 'old'||i,1,i,'p','Note','old note', '2026-12-14',0 FROM seq;`);
  const today = () => noteLabels(sql, { profile: "p", day });
  expect(today()).toEqual([{ id: "n", body: "Café sketches" }]);
  expect(noteLabels(sql, { profile: "other", day })).toEqual([]);
  if (process.env.DAYOS_BENCH) {
    const median = (fn: () => unknown) => {
      const samples = Array.from({ length: 15 }, () => {
        const start = process.hrtime.bigint();
        fn();
        return Number(process.hrtime.bigint() - start) / 1e6;
      });
      return samples.sort((a, b) => a - b)[7];
    };
    console.log(
      "5000 notes, median ms, previous / Today",
      median(() =>
        sql.getAllSync(
          "SELECT id,substr(coalesce(nullif(title,''),body),1,280) body,day,archived FROM notebook WHERE trashed IS NULL ORDER BY pinned DESC, updated DESC",
        ),
      ),
      median(today),
    );
  }
  moveNote(sql, readNote(sql, "n")!, "Archive");
  expect(today()).toEqual([]);
  for (const owner of [{ task: "t" }, { project: "pr" }])
    expect(noteLabels(sql, owner).map((r) => r.id)).toEqual(["n"]);
  moveNote(sql, readNote(sql, "n")!, "Trash");
  expect(noteLabels(sql, { task: "t" })).toEqual([]);
  expect(noteLabels(sql, { project: "pr" })).toEqual([]);
});

test("preview edits keep the full text and reject stale rows", () => {
  const body = "- [ ] Review\n" + "full detail ".repeat(80);
  saveNote(sql, "p", { ...readNote(sql, "n")!, body });
  const excerpt = notebook(sql, "All")[0]!;
  expect(excerpt.body.length).toBe(180);
  changePreview(sql, "p", excerpt, "pin");
  expect(readNote(sql, "n")?.body).toBe(body);
  expect(() => changePreview(sql, "p", excerpt, 0)).toThrow();
  changePreview(sql, "p", notebook(sql, "Pinned")[0]!, 0);
  expect(readNote(sql, "n")?.body).toBe(body.replace("[ ]", "[x]"));
});
test("archive tab restores an archived note to the main notebook", () => {
  moveNote(sql, readNote(sql, "n")!, "Archive");
  render(
    <Session.Provider value={session}>
      <Notes />
    </Session.Provider>,
  );
  expect(screen.queryByText("Café sketches")).toBeNull();
  fireEvent.press(screen.getByText("Archive"));
  expect(screen.getByText("Café sketches")).toBeTruthy();
  fireEvent.press(screen.getByText("Unarchive"));
  fireEvent.press(screen.getByText("Notes"));
  expect(screen.getByText("Café sketches")).toBeTruthy();
});
