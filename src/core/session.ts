import type { Section, Appointment } from "./work";
import type { Kind, Transaction } from "./ledger";
import { createContext, useContext } from "react";
import { create } from "zustand";
import type { Connection, Owner, snapshot } from "./database";
export const Session = createContext<
  | (ReturnType<typeof snapshot> & {
      c: Connection;
      p: Owner;
      refresh: () => void;
      profileSaved?: (p: Owner) => void;
      restored?: (owner: Owner) => void;
      edit: (p: Owner) => void;
    })
  | null
>(null);
export const useSession = () => useContext(Session)!;
type Mode =
  | import("../features/Settings").Group
  | "Alert preferences"
  | Section
  | "Workspace"
  | "Habit"
  | "Habits"
  | "Focus"
  | "Insights"
  | "Event"
  | "Notice"
  | "Payment review"
  | "Project"
  | "Task"
  | "Journal"
  | "Note"
  | "Account"
  | "Search"
  | "Receipt"
  | "Choose"
  | "Schedule"
  | "Today’s tasks"
  | "Accounts"
  | "Savings goals"
  | "New goal"
  | "Appearance"
  | "Security"
  | "Backups"
  | "Alerts"
  | "Alarm"
  | "Reminder"
  | "Savings contribution"
  | "Finance menu"
  | "Categories"
  | "Reports"
  | "Plans"
  | "Explore"
  | "Goal details"
  | "Edit goal"
  | "Plan details"
  | "New payment plan"
  | "New debt"
  | "Weekly review"
  | "Task details"
  | "Project details"
  | "Edit profile"
  | Kind
  | null;
export type PageParams = {
  key: string;
  step?: string;
  mode: Mode;
  target?: string;
  initialProject?: string;
  initialDay?: string;
  seed?: {
    title: string;
    priority?: import("./tasks").Task["priority"];
    notes?: string[];
    description?: string;
  };
  purpose?: Appointment;
  entry?: Transaction;
  duplicate: boolean;
};
type Navigation = PageParams & {
  pages: PageParams[];
  openStep: (title: string) => void;
  back: (key?: string) => void;
  editor: (
    mode: NonNullable<Mode>,
    target?: string,
    initialProject?: string,
    initialDay?: string,
    purpose?: Appointment,
    seed?: PageParams["seed"],
  ) => void;
  show: (mode: Mode, entry?: Transaction, duplicate?: boolean) => void;
};
const root: PageParams = {
  key: "root",
  step: undefined,
  mode: null,
  duplicate: false,
  target: undefined,
  initialProject: undefined,
  initialDay: undefined,
  seed: undefined,
  purpose: undefined,
  entry: undefined,
};
let sequence = 0;
function visit(state: Navigation, params: Partial<PageParams>) {
  if (!params.mode) return { ...root, pages: [] };
  const next = { ...root, ...params, key: String(++sequence) };
  const index = state.pages.findIndex(
    (p) =>
      p.mode === next.mode &&
      p.target === next.target &&
      p.entry?.id === next.entry?.id &&
      p.duplicate === next.duplicate &&
      p.initialProject === next.initialProject &&
      p.initialDay === next.initialDay &&
      p.seed?.title === next.seed?.title &&
      p.seed?.priority === next.seed?.priority &&
      p.seed?.notes?.[0] === next.seed?.notes?.[0] &&
      p.purpose === next.purpose,
  );
  if (index >= 0)
    return { ...state.pages[index], pages: state.pages.slice(0, index + 1) };
  const replace =
    state.mode === "Choose" ||
    state.mode === "Explore" ||
    state.mode === "Finance menu" ||
    (state.mode === next.mode &&
      !state.target &&
      next.target &&
      ["Client", "Freelance", "Application", "Learning"].includes(next.mode!));
  return {
    ...next,
    pages: [...(replace ? state.pages.slice(0, -1) : state.pages), next],
  };
}
const navigation = create<Navigation>((set) => ({
  ...root,
  pages: [],
  openStep: (step) =>
    set((state) =>
      state.pages.length
        ? {
            step,
            pages: state.pages.map((p) =>
              p.key === state.key ? { ...p, step } : p,
            ),
          }
        : state,
    ),
  back: (key) =>
    set((state) => {
      if (key && key !== state.key) return state;
      if (state.step)
        return {
          step: undefined,
          pages: state.pages.map((p) =>
            p.key === state.key ? { ...p, step: undefined } : p,
          ),
        };
      const pages = state.pages.slice(0, -1);
      return { ...(pages.at(-1) ?? root), pages };
    }),
  editor: (mode, target, initialProject, initialDay, purpose, seed) =>
    set((state) =>
      visit(state, { mode, target, initialProject, initialDay, purpose, seed }),
    ),
  show: (mode, entry, duplicate = false) =>
    set((state) => visit(state, { mode, entry, duplicate })),
}));
// Keep a mounted parent bound to its own record while a child editor is active.
export const PageContext = createContext<PageParams | null>(null);
function useNavigation<T = Navigation>(select?: (state: Navigation) => T) {
  const page = useContext(PageContext);
  const current = navigation();
  const state = page ? { ...current, ...page } : current;
  return select ? select(state) : (state as T);
}
export const useSheet = Object.assign(useNavigation, navigation);
export function localDay(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
