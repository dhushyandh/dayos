import { PageLayer, usePageBlur } from "../shared/PageLayer";
import { FinanceTool } from "./finance/Finance";
import { Settings, groups } from "./Settings";
import { PinSettings, DataTools } from "./DataTools";
import { Alerts, Review } from "./calendar/Alerts";
import { Personalize, Savings } from "./Personalize";
import { useStyle, Type, useColors } from "../shared/ui";
import { Workspace } from "./Workspace";
import { areaOf } from "../core/work";
import { HabitEditor, Habits } from "./productivity/Habits";
import { Focus, Insights } from "./productivity/Focus";
import { Search } from "./notes/Workspace";
import { NoteEditor, JournalEditor } from "./notes/Editor";
import { useRef, useEffect, type ReactNode } from "react";
import { Accounts } from "./Pages";
import { Plans, PlanPage } from "./finance/Plans";
import { Capture } from "./tasks/Capture";
import {
  WeeklyReview,
  TodayTasks,
  TaskDetails,
  ProjectList,
} from "./tasks/Planner";
import { PageContext, localDay, useSheet, useSession } from "../core/session";
import { EventForm, Calendar } from "./calendar/Calendar";
import { TaskForm, ProjectForm } from "./tasks/Editor";
import {
  Alert,
  Image,
  BackHandler,
  Platform,
  View,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { addAccount } from "../core/database";
import { TransactionForm } from "./finance/TransactionForm";
import { linked } from "../core/ledger";
import { AccountForm } from "./Setup";
import {
  ArrowLeft,
  Wallet,
  ArrowUpRight,
  ArrowRightLeft,
  Landmark,
  Target,
  PiggyBank,
  SquareCheck,
  CalendarPlus,
  Bell,
  Folder,
  Flame,
  Timer,
  NotebookPen,
  BookOpen,
  Briefcase,
  UserRound,
  Palette,
  ChartNoAxesColumn,
  Search as SearchIcon,
} from "lucide-react-native";
import { Label } from "../shared/Mobile";
const quick = [
  [
    "Money",
    [
      ["Expense", Wallet],
      ["Income", ArrowUpRight],
      ["Transfer", ArrowRightLeft],
      ["Account", Landmark],
      ["New goal", Target],
      ["Savings contribution", PiggyBank],
    ],
  ],
  [
    "Planning",
    [
      ["Task", SquareCheck],
      ["Event", CalendarPlus],
      ["Alarm", Bell],
      ["Reminder", Bell],
      ["Project", Folder],
    ],
  ],
  [
    "Daily routines",
    [
      ["Habit", Flame],
      ["Focus", Timer],
      ["Note", NotebookPen],
      ["Journal", BookOpen],
      ["Workspace", Briefcase],
    ],
  ],
] as const;
const explore = [
  [
    "Your day",
    [
      ["Search", SearchIcon],
      ["Workspace", Briefcase],
      ["Habits", Flame],
      ["Focus", Timer],
      ["Insights", ChartNoAxesColumn],
      ["Journal", BookOpen],
    ],
  ],
  [
    "Preferences",
    [
      ["Profile", UserRound],
      ["Appearance", Palette],
      ["Alerts", Bell],
    ],
  ],
] as const;
function Launcher({ menu }: { menu: boolean }) {
  const c = useColors(),
    show = useSheet((s) => s.show);
  return (
    <>
      {!menu && <Capture />}
      {(menu ? explore : quick).map(([title, items]) => (
        <View key={title} style={{ gap: 10 }}>
          <Type kind="section">{title}</Type>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {items.map(([name, Icon], i) => {
              const tint = [c.clay, c.sage, c.lavender, c.sky][i % 4]!;
              return (
                <Pressable
                  key={name}
                  accessibilityRole="button"
                  accessibilityLabel={name}
                  onPress={() => show(name)}
                  style={({ pressed }) => ({
                    flexGrow: 1,
                    flexBasis: "46%",
                    minWidth: 128,
                    flexDirection: "row",
                    gap: 7,
                    alignItems: "center",
                    borderRadius: 17,
                    minHeight: 62,
                    padding: 9,
                    backgroundColor: pressed ? tint + "30" : c.paper,
                    borderColor: c.line,
                    borderWidth: 1,
                  })}
                >
                  <View
                    style={{
                      backgroundColor: tint + "20",
                      padding: 8,
                      borderRadius: 13,
                    }}
                  >
                    <Icon color={c.night ? c.ink : tint} size={21} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Label font="Bold" size={14}>
                      {name}
                    </Label>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </>
  );
}
export function PageStack({
  children,
  menu,
}: {
  children: ReactNode;
  menu?: ReactNode;
}) {
  const pages = useSheet((s) => s.pages),
    blur = usePageBlur(pages),
    color = useColors();
  return (
    <View style={{ flex: 1, backgroundColor: color.bg, overflow: "hidden" }}>
      <PageLayer depth={pages.length} blur={blur}>
        {children}
      </PageLayer>
      {pages.map((page, i) => {
        const depth = pages.length - 1 - i;
        return (
          <PageContext.Provider key={page.key} value={page}>
            <PageLayer depth={depth} blur={blur}>
              <PageScreen active={depth === 0} menu={menu} />
            </PageLayer>
          </PageContext.Provider>
        );
      })}
    </View>
  );
}
function PageScreen({ active, menu }: { active: boolean; menu?: ReactNode }) {
  const style = useStyle(),
    { c, p, refresh, restored } = useSession(),
    { mode, key, step, back, entry, duplicate, target, initialDay } =
      useSheet(),
    color = useColors();
  const dirty = useRef(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => scroll.current?.scrollTo({ y: 0, animated: false }), [step]);
  const group = groups.find((g) => g === mode);
  const panel =
    !!group ||
    mode === "Finance menu" ||
    mode === "Plans" ||
    mode === "Reports" ||
    mode === "Categories" ||
    mode === "Edit profile" ||
    mode === "Goal details" ||
    mode === "Edit goal" ||
    mode === "Plan details" ||
    mode === "New debt" ||
    mode === "New payment plan" ||
    mode === "Project details" ||
    mode === "Weekly review" ||
    mode === "Task details" ||
    mode === "Schedule" ||
    mode === "Today’s tasks" ||
    mode === "Accounts" ||
    mode === "Savings goals" ||
    mode === "New goal" ||
    mode === "Alert preferences" ||
    mode === "Appearance" ||
    mode === "Backups" ||
    mode === "Security" ||
    mode === "Alerts" ||
    mode === "Workspace" ||
    mode === "Freelance" ||
    mode === "Learning" ||
    mode === "Application" ||
    mode === "Habits" ||
    mode === "Focus" ||
    mode === "Insights";
  const writing = mode === "Note" || mode === "Journal";
  function close() {
    if (mode === "Edit profile" && dirty.current) {
      Alert.alert(
        "Discard profile changes?",
        "Your saved profile will stay unchanged.",
        [
          { text: "Keep editing" },
          {
            text: "Discard",
            style: "destructive",
            onPress: () => {
              dirty.current = false;
              back(key);
            },
          },
        ],
      );
      return;
    }
    if (writing && dirty.current) return;
    if (writing) refresh();
    back(key);
  }
  function done() {
    refresh();
    back(key);
  }
  useEffect(() => {
    if (!active) return;
    if (Platform.OS === "web") {
      const escape = (event: KeyboardEvent) => {
        if (event.key === "Escape") close();
      };
      window.addEventListener("keydown", escape);
      window.addEventListener("dayos-back", close);
      return () => {
        window.removeEventListener("keydown", escape);
        window.removeEventListener("dayos-back", close);
      };
    }
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      close();
      return true;
    });
    return () => listener.remove();
  });
  if (!mode) return null;
  const illustrated =
    !step &&
    ["Task", "Event", "Project", "Reminder", "Habit", "Choose"].includes(mode);
  const area = mode === "Project" && target ? areaOf(c.sql, target) : undefined;
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            paddingHorizontal: 12,
            paddingVertical: illustrated ? 20 : 13,
            borderBottomColor: color.line,
            borderBottomWidth: illustrated ? 0 : 1,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={close}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: 22,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: pressed ? color.line : color.paper,
            })}
          >
            <ArrowLeft size={23} color={color.ink} />
          </Pressable>
          <Label style={{ flex: 1 }} font="Serif" size={illustrated ? 29 : 27}>
            {step
              ? step
              : mode === "Explore"
                ? "Explore DayOS"
                : mode === "Today’s tasks" &&
                    initialDay &&
                    initialDay !== localDay(new Date())
                  ? "Scheduled tasks"
                  : mode === "Habits" && target
                    ? "Habit details"
                    : mode === "Receipt"
                      ? "Scan receipt"
                      : area
                        ? area
                        : panel
                          ? mode
                          : entry
                            ? duplicate
                              ? "Duplicate entry"
                              : linked(c.sql, entry.id)
                                ? "Payment"
                                : "Edit entry"
                            : mode === "Search"
                              ? "Search DayOS"
                              : mode === "Journal"
                                ? "Journal"
                                : mode === "Notice"
                                  ? "Reminder"
                                  : mode === "Payment review"
                                    ? "Payment"
                                    : mode === "Choose"
                                      ? "Quick add"
                                      : target
                                        ? "Edit " + mode.toLowerCase()
                                        : "New " + mode.toLowerCase()}
          </Label>
          {illustrated && (
            <Image
              accessible={false}
              source={require("../../assets/morning.webp")}
              resizeMode="stretch"
              style={{
                width: "33%",
                height: 58,
                opacity: color.night ? 0.48 : 0.92,
              }}
            />
          )}
        </View>
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            alignSelf: "center",
            width: "100%",
            maxWidth: 700,
            gap: style.density === "Compact" ? 10 : 16,
            padding: style.density === "Compact" ? 12 : 16,
            paddingTop: illustrated ? 0 : 16,
            paddingBottom: 40,
          }}
        >
          {mode === "Finance menu" ||
          mode === "Plans" ||
          mode === "Reports" ||
          mode === "Categories" ? (
            <FinanceTool />
          ) : mode === "Explore" ? (
            (menu ?? <Launcher menu />)
          ) : mode === "Choose" ? (
            <Launcher menu={false} />
          ) : mode === "Weekly review" ? (
            <WeeklyReview />
          ) : mode === "Task details" ? (
            <TaskDetails />
          ) : mode === "Project details" ? (
            <ProjectList detail={target} />
          ) : mode === "Edit profile" ? (
            <Settings group="Profile" dirty={dirty} />
          ) : mode === "Profile" ||
            mode === "Privacy" ||
            mode === "Storage" ||
            mode === "Help" ||
            mode === "About" ||
            mode === "App updates" ||
            mode === "General" ? (
            <Settings
              key={mode === "Profile" ? JSON.stringify([p.name, active]) : mode}
              group={mode}
              dirty={dirty}
            />
          ) : mode === "Alert preferences" ? (
            <Alerts settings />
          ) : mode === "Accounts" ? (
            <Accounts />
          ) : mode === "Schedule" ? (
            <Calendar
              today={localDay(new Date())}
              initial={initialDay}
              initialView="Day"
            />
          ) : mode === "Today’s tasks" ? (
            <TodayTasks day={initialDay || localDay(new Date())} />
          ) : mode === "New goal" ||
            mode === "Edit goal" ||
            mode === "Goal details" ||
            mode === "Plan details" ||
            mode === "New payment plan" ||
            mode === "New debt" ? (
            <PlanPage />
          ) : mode === "Savings goals" ? (
            <Plans />
          ) : mode === "Appearance" ? (
            <Personalize />
          ) : mode === "Backups" ? (
            <DataTools c={c} refresh={refresh} finish={(o) => restored?.(o)} />
          ) : mode === "Security" ? (
            <PinSettings />
          ) : mode === "Alerts" ? (
            <Alerts />
          ) : mode === "Savings contribution" ? (
            <Savings done={done} />
          ) : mode === "Workspace" ||
            mode === "Client" ||
            mode === "Freelance" ||
            mode === "Learning" ||
            mode === "Application" ? (
            <Workspace
              key={mode + target}
              section={mode === "Workspace" ? undefined : mode}
              target={target}
            />
          ) : area ? (
            <Workspace key={target} section={area} target={target} />
          ) : mode === "Habit" ? (
            <HabitEditor done={done} />
          ) : mode === "Habits" ? (
            <Habits />
          ) : mode === "Focus" ? (
            <Focus />
          ) : mode === "Insights" ? (
            <Insights />
          ) : mode === "Search" ? (
            <Search sheet />
          ) : mode === "Event" || mode === "Alarm" || mode === "Reminder" ? (
            <EventForm key={target ?? "event"} done={done} />
          ) : mode === "Notice" || mode === "Payment review" ? (
            <Review key={target} done={done} />
          ) : mode === "Task" ? (
            <TaskForm key={target ?? "new"} done={done} />
          ) : mode === "Project" ? (
            <ProjectForm key={target ?? "newProject"} done={done} />
          ) : mode === "Note" ? (
            <NoteEditor key={target ?? "newNote"} dirty={dirty} done={done} />
          ) : mode === "Journal" ? (
            <JournalEditor
              key={initialDay ?? "journal"}
              dirty={dirty}
              done={done}
            />
          ) : mode !== "Account" ? (
            <TransactionForm
              key={duplicate ? "copy" : "original"}
              kind={mode === "Receipt" ? "Expense" : mode}
              receipt={mode === "Receipt"}
              entry={entry}
              duplicate={duplicate}
              done={done}
            />
          ) : (
            <AccountForm
              cancel={close}
              save={(a) => {
                addAccount(c, p, a);
                done();
              }}
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
