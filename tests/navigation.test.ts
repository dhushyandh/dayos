import { useSheet } from "../src/core/session";
const nav = useSheet.getState;
beforeEach(() => nav().show(null));
test("quick add replaces the launcher and Back restores the original list", () => {
  nav().show("Choose");
  nav().show("Task");
  expect(nav().pages.map((p) => p.mode)).toEqual(["Task"]);
  nav().back();
  expect(nav().mode).toBeNull();
});
test("nested editors retain record context and stale callbacks cannot pop their parent", () => {
  nav().editor("Freelance", "project");
  nav().editor("Task", undefined, "project", "2026-12-17");
  const key = nav().key;
  nav().back(key);
  nav().back(key);
  expect(nav()).toMatchObject({
    mode: "Freelance",
    target: "project",
    initialDay: undefined,
    initialProject: undefined,
  });
});
test("revisiting an ancestor unwinds history and a security reset clears all pages", () => {
  nav().show("Workspace");
  nav().editor("Client", "client");
  nav().show("Workspace");
  expect(nav().pages).toHaveLength(1);
  nav().editor("Journal", undefined, undefined, "2026-12-17");
  nav().show(null);
  nav().back();
  expect(nav()).toMatchObject({
    mode: null,
    pages: [],
    target: undefined,
    entry: undefined,
    initialDay: undefined,
  });
});
test("editing a habit returns to its details then the list", () => {
  nav().show("Habits");
  nav().editor("Habits", "water");
  nav().editor("Habit", "water");
  nav().back();
  expect(nav().target).toBe("water");
  nav().back();
  expect(nav().mode).toBe("Habits");
  expect(nav().target).toBeUndefined();
});
test("Back from options retains the editor and a lock clears the draft step", () => {
  nav().editor("Task", "t");
  const key = nav().key;
  nav().openStep("Task options");
  nav().back(key);
  expect(nav()).toMatchObject({
    key,
    mode: "Task",
    target: "t",
    step: undefined,
  });
  nav().openStep("Task options");
  nav().show(null);
  expect(nav()).toMatchObject({ pages: [], step: undefined });
});
