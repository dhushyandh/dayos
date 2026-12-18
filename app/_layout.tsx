import { WritingPreferences } from "../src/shared/WriteAssist";
import { Brand, Mark } from "../src/shared/Brand";
import { policy, verifyPin, shouldLock } from "../src/core/access";
import { appearance } from "../src/core/appearance";
import { DataTools } from "../src/features/DataTools";
import {
  Field,
  useStyle,
  Button,
  Page,
  Type,
  Theme,
  useColors,
} from "../src/shared/ui";
import { recover, active, deadline } from "../src/core/focus";
import * as N from "expo-notifications";
import { respond } from "../src/core/responses";
import {
  channels,
  syncCalendar,
  syncRoutines,
  history,
} from "../src/core/notices";
import { syncTaskReminders } from "../src/core/taskReminders";
import { catchUp } from "../src/core/planning";
import { syncReminders } from "../src/core/financeReminders";
import { local } from "../src/core/local";
import { Tabs, router, usePathname } from "expo-router";
import {
  CalendarDays,
  Wallet,
  House,
  NotebookPen,
  LayoutGrid,
  Plus,
} from "lucide-react-native";
import { AppState, Pressable, Alert } from "react-native";
import { useState, useEffect, useRef } from "react";
import { useFonts } from "expo-font";
import { usePreventScreenCapture } from "expo-screen-capture";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  open,
  Connection,
  Owner,
  snapshot,
  update,
} from "../src/core/database";
import { profiles } from "../src/core/schema";
import { verify } from "../src/core/device";
import { Session, useSheet, localDay } from "../src/core/session";
import { Setup } from "../src/features/Setup";
import { PageStack } from "../src/features/PageStack";
const tabs = [
  ["index", "Today", House],
  ["finance", "Finance", Wallet],
  ["planner", "Planner", CalendarDays],
  ["notes", "Notes", NotebookPen],
  ["more", "More", LayoutGrid],
] as const;
function Navigation({ start }: { start: string }) {
  const motion = useStyle().motion,
    colors = useColors(),
    insets = useSafeAreaInsets(),
    show = useSheet((s) => s.show);
  const pathname = usePathname();
  const launched = useRef(false);
  useEffect(() => {
    if (launched.current) return;
    launched.current = true;
    const route = tabs.find((t) => t[1] === start)?.[0];
    if (pathname === "/" && route && route !== "index")
      router.replace(`/${route}`);
  }, [pathname, start]);
  return (
    <PageStack>
      <Tabs
        screenOptions={{
          headerShown: false,
          animation: motion === "Reduced" ? "none" : "fade",
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.sub,
          tabBarStyle: {
            height: 64 + insets.bottom,
            paddingTop: 5,
            paddingRight: 52,
            backgroundColor: colors.paper,
            borderTopColor: colors.line,
          },
          tabBarLabelStyle: { fontFamily: "Bold", fontSize: 11 },
        }}
      >
        {tabs.map(([name, title, Icon]) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              tabBarActiveBackgroundColor: colors.clay + "19",
              tabBarItemStyle: {
                borderRadius: 24,
                marginHorizontal: 1,
                marginBottom: 4,
              },
              tabBarIcon: ({ color, focused }) => (
                <Icon
                  size={22}
                  color={color}
                  fill={focused && name === "index" ? color : "none"}
                />
              ),
            }}
          />
        ))}
      </Tabs>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quick add"
        onPress={() => show("Choose")}
        style={{
          position: "absolute",
          right: 5 + insets.right,
          bottom: 10 + insets.bottom,
          width: 44,
          height: 44,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.night ? colors.ink : "#503628",
          borderRadius: 28,
        }}
      >
        <Plus size={26} color={colors.bg} />
      </Pressable>
    </PageStack>
  );
}
function Home({
  c,
  p,
  set,
  restored,
}: {
  c: Connection;
  p: Owner;
  set: (p: Owner) => void;
  restored: (p: Owner) => void;
}) {
  const [data, load] = useState(() => snapshot(c));
  const [, updated] = useState(0);
  const [tick, wake] = useState(0);
  useEffect(() => {
    const key = () =>
      localDay(new Date()) + "-" + new Date().getTimezoneOffset();
    let day = key(),
      lastTick = Date.now();
    const received = N.addNotificationReceivedListener((n) => {
      history(c.sql, n.request.identifier, "Received");
      updated((x) => x + 1);
    });
    function handle(r: N.NotificationResponse) {
      if (AppState.currentState === "background") return;
      try {
        respond(c.sql, r.notification.request.identifier, r.actionIdentifier);
        wake((x) => x + 1);
      } catch {
        Alert.alert(
          "Reminder unavailable",
          "Open Planner to check your schedule.",
        );
      } finally {
        N.clearLastNotificationResponse();
      }
    }
    function check() {
      const last = N.getLastNotificationResponse();
      if (last) handle(last);
    }
    const response = N.addNotificationResponseReceivedListener(handle);
    check();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") {
        check();
        wake((x) => x + 1);
      }
    });
    const timer = setInterval(() => {
      const next = key();
      const elapsed = Date.now() - lastTick;
      lastTick = Date.now();
      if (next !== day || Math.abs(elapsed - 30000) > 60000) {
        day = next;
        wake((x) => x + 1);
      }
    }, 30000);
    return () => {
      sub.remove();
      received.remove();
      response.remove();
      clearInterval(timer);
    };
  }, [c]);
  useEffect(() => {
    const day = localDay(new Date());
    let finished = false;
    try {
      finished = recover(c.sql);
    } catch {
      Alert.alert(
        "Timer recovery failed",
        "Reopen Focus to check your session.",
      );
    }
    try {
      if (catchUp(c.sql, day) || finished) {
        const next = snapshot(c);
        let disposed = false;
        queueMicrotask(() => {
          if (!disposed) load(next);
        });
        return () => {
          disposed = true;
        };
      }
    } catch {
      Alert.alert(
        "Automatic entry failed",
        "Check your active payment plans in Finance.",
      );
    }
    channels()
      .then(() =>
        Promise.all([
          syncReminders(c.sql, day),
          syncTaskReminders(c.sql),
          syncCalendar(c.sql),
          syncRoutines(c.sql),
        ]),
      )
      .then(() => updated((x) => x + 1))
      .catch(() =>
        Alert.alert(
          "Reminder sync failed",
          "Check Android notification settings. Your records are saved.",
        ),
      );
  }, [c, data, tick]);
  useEffect(() => {
    const session = active(c.sql);
    const end = session && deadline(session);
    if (!end) return;
    const timer = setTimeout(
      () => wake((x) => x + 1),
      Math.max(10, end - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [c, data, tick]);
  function edit(next: Owner) {
    try {
      update(c, next);
      set(next);
    } catch {
      Alert.alert("Changes could not be saved.");
    }
  }
  const preferences = local(c.sql);
  return (
    <Theme
      mode={p.theme}
      settings={{
        ...appearance(c.sql),
        haptics: preferences.haptics,
        logo: preferences.logo,
      }}
    >
      <Session.Provider
        value={{
          c,
          p,
          ...data,
          refresh: () => load(snapshot(c)),
          edit,
          profileSaved: set,
          restored,
        }}
      >
        <WritingPreferences.Provider value={preferences}>
          <Navigation start={preferences.start} />
        </WritingPreferences.Provider>
      </Session.Provider>
    </Theme>
  );
}
export default function Root() {
  usePreventScreenCapture();
  const [fonts, fontError] = useFonts({
    Serif: require("@expo-google-fonts/newsreader/500Medium/Newsreader_500Medium.ttf"),
    Italic: require("@expo-google-fonts/newsreader/400Regular_Italic/Newsreader_400Regular_Italic.ttf"),
    Sans: require("@expo-google-fonts/dm-sans/400Regular/DMSans_400Regular.ttf"),
    Bold: require("@expo-google-fonts/dm-sans/600SemiBold/DMSans_600SemiBold.ttf"),
  });
  const [pin, type] = useState(""),
    [generation, bump] = useState(0),
    away = useRef<number | null>(null),
    epoch = useRef(0);
  const [c, connect] = useState<Connection>(),
    [p, set] = useState<Owner>(),
    [locked, lock] = useState(true),
    [failed, fail] = useState(false),
    [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    open()
      .then((db) => {
        if (!active) return;
        const owner = db.db.select().from(profiles).get();
        set(owner);
        lock(!!owner?.lock || !!policy(db.sql).pin_id);
        connect(db);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    function secure() {
      useSheet.getState().show(null);
      type("");
      lock(true);
    }
    const sub = AppState.addEventListener("change", (state) => {
      if (!c || !p) return;
      if (state === "background") {
        away.current ??= Date.now();
        const settings = policy(c.sql);
        if (settings.timeout && (p.lock || settings.pin_id) && !timer)
          timer = setTimeout(secure, settings.timeout * 60000);
        epoch.current++;
        type("");
      }
      if (away.current !== null) {
        if (shouldLock(policy(c.sql), p.lock, Date.now() - away.current)) {
          secure();
        }
        if (state === "active") {
          away.current = null;
          clearTimeout(timer);
          timer = undefined;
        }
      }
    });
    return () => {
      sub.remove();
      clearTimeout(timer);
    };
  }, [p, c]);
  async function unlock() {
    try {
      const before = epoch.current;
      if (
        (await verify()) &&
        before === epoch.current &&
        AppState.currentState === "active"
      )
        lock(false);
      else Alert.alert("Authentication required");
    } catch {
      Alert.alert("Biometrics unavailable");
    }
  }
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Theme mode={p?.theme ?? "System"}>
        {failed || fontError ? (
          <Page>
            <Type>
              DayOS could not open safely. Keep app data intact and check your
              native build.
            </Type>
            {failed && (
              <Button
                label="Retry"
                onPress={() => {
                  fail(false);
                  retry((n) => n + 1);
                }}
              />
            )}
          </Page>
        ) : !fonts || !c ? (
          <Page>
            <Mark size={56} />
            <Type>Opening DayOS…</Type>
          </Page>
        ) : !p ? (
          <Setup
            connection={c}
            restore={
              <DataTools
                c={c}
                initial
                finish={(o) => {
                  set(o);
                  lock(!!o.lock || !!policy(c.sql).pin_id);
                }}
              />
            }
            finish={(o) => {
              set(o);
              lock(false);
            }}
          />
        ) : locked ? (
          <Page>
            <Brand />
            <Type kind="title">Unlock your day</Type>
            {!!policy(c.sql).pin_id && (
              <>
                <Field
                  label="PIN"
                  secureTextEntry
                  keyboardType="number-pad"
                  maxLength={12}
                  value={pin}
                  onChangeText={type}
                />
                <Button
                  label="Unlock with PIN"
                  onPress={() => {
                    type("");
                    try {
                      if (verifyPin(c.sql, pin)) lock(false);
                      else
                        Alert.alert(
                          "Unable to unlock",
                          policy(c.sql).retry > Date.now()
                            ? "Too many attempts. Try again later."
                            : "Check your PIN.",
                        );
                    } catch {
                      Alert.alert("Secure storage unavailable");
                    }
                  }}
                />
              </>
            )}
            {p.lock && (
              <Button label="Unlock with biometrics" onPress={unlock} />
            )}
          </Page>
        ) : (
          <Home
            key={generation}
            c={c}
            p={p}
            set={set}
            restored={(o) => {
              useSheet.getState().show(null);
              set(o);
              bump((n) => n + 1);
              lock(!!o.lock || !!policy(c.sql).pin_id);
            }}
          />
        )}
      </Theme>
    </GestureHandlerRootView>
  );
}

export function ErrorBoundary({ retry }: { retry: () => Promise<void> }) {
  usePreventScreenCapture();
  return (
    <Theme mode="System">
      <Page>
        <Type kind="title">This screen couldn’t open</Type>
        <Type>
          Try again or restart DayOS. If it keeps happening, check available
          storage. Do not clear app storage or uninstall without a verified
          backup.
        </Type>
        <Button label="Try again" onPress={() => void retry()} />
      </Page>
    </Theme>
  );
}
