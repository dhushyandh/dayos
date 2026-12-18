import { useClock } from "../../shared/useClock";
import {
  enabled,
  local,
  markRead,
  removeHistory,
  saveLocal,
  scopes,
  unread,
  Local,
} from "../../core/local";
import { useStyle, Button, Field, Type, Row, Choices } from "../../shared/ui";
import { commitTime } from "../../core/timeInput";
import { useNotificationAccess } from "../../shared/useNotificationAccess";
import { useState } from "react";
import { Alert, Linking, View } from "react-native";
import * as N from "expo-notifications";
import { useSession, useSheet, localDay } from "../../core/session";
import {
  prefs,
  configure,
  lookup,
  snooze,
  dismiss,
  current,
  history,
  Job,
} from "../../core/notices";
import { reminders } from "../../core/device";
import { times, events } from "../../core/calendar";
import { message, money } from "../../core/ledger";
import { complete, task, tasks } from "../../core/tasks";
import { plans, goals } from "../../core/planning";
import { windows } from "../../core/insights";
import { PaymentCard, GoalCard } from "../finance/Plans";
const options = [
  ["morning", "Daily planning"],
  ["evening", "Evening review"],
  ["overdue", "Overdue task digest"],
  ["quiet_start", "Quiet hours start"],
  ["quiet_end", "Quiet hours end"],
] as const;
export function Alerts({ settings = false }: { settings?: boolean }) {
  const now = useClock();
  const hour12 = useStyle().clock === "12-hour";
  const {
      c: { sql },
      refresh,
    } = useSession(),
    editor = useSheet((s) => s.editor);
  const [d, set] = useState(() => prefs(sql)),
    [section, select] = useState(settings ? "Settings" : "Upcoming"),
    [status, report] = useState(""),
    access = useNotificationAccess(),
    allowed = access === "granted";
  const optionsLocal = local(sql);
  function update(changes: Partial<Local>) {
    try {
      saveLocal(sql, { ...optionsLocal, ...changes });
      refresh();
    } catch {
      report("Settings could not be saved.");
    }
  }
  const list =
    section === "Upcoming"
      ? sql.getAllSync<Job>(
          "SELECT * FROM notification_jobs WHERE state IN ('Scheduled','Pending') AND fire>? ORDER BY fire LIMIT 50",
          now,
        )
      : [];
  const log =
    section === "History"
      ? sql.getAllSync<{
          id: number;
          kind: string;
          created: number;
          seen: number;
          action: string;
          job: string;
        }>(
          "SELECT h.*,j.kind,EXISTS(SELECT 1 FROM history_reads r WHERE r.id=h.id) seen FROM notification_history h JOIN notification_jobs j ON h.job=j.id ORDER BY h.id DESC LIMIT 80",
        )
      : [];
  return (
    <>
      <Type tone="sub">{unread(sql)} unread history entries</Type>
      <Choices
        values={["Upcoming", "History", "Settings"]}
        value={section}
        set={select}
      />
      {!allowed && access !== "checking" && (
        <>
          <Type tone="sub">
            {access === "unknown"
              ? "Could not check notification access."
              : "Notifications are off. Your calendar still works offline."}
          </Type>
          <Button
            label={
              access === "blocked"
                ? "Open Android settings"
                : "Allow notifications"
            }
            onPress={async () => {
              try {
                if (access === "blocked") return await Linking.openSettings();
                report("");
                await reminders();
                refresh();
              } catch {
                report("Permission check failed.");
              }
            }}
          />
        </>
      )}
      {!!status && <Type tone="accent">{status}</Type>}
      {section === "Settings" ? (
        <>
          <Type kind="section">Delivery</Type>
          <Type>
            Android permission ·{" "}
            {allowed
              ? "Allowed for all features"
              : access === "checking"
                ? "Checking…"
                : "Off"}
          </Type>
          <Button
            label={
              optionsLocal.alerts ? "Pause all alerts" : "Resume all alerts"
            }
            onPress={() => update({ alerts: !optionsLocal.alerts })}
          />
          {scopes.map((key, i) => (
            <Button
              key={key}
              quiet
              disabled={!optionsLocal.alerts}
              label={
                ["Calendar", "Tasks", "Habits & focus", "Finance"][i] +
                " · " +
                (enabled(sql, key) ? "On" : "Off")
              }
              onPress={() =>
                update({
                  muted: optionsLocal.muted.includes(key)
                    ? optionsLocal.muted.filter((x) => x !== key)
                    : [...optionsLocal.muted, key],
                })
              }
            />
          ))}
          <Button
            quiet
            label={
              optionsLocal.privateAlerts
                ? "Alerts · Generic"
                : "Alerts · Category"
            }
            onPress={() =>
              update({ privateAlerts: !optionsLocal.privateAlerts })
            }
          />
          <Button
            quiet
            label="Send test notification"
            disabled={!allowed || !optionsLocal.alerts}
            onPress={async () => {
              try {
                await N.scheduleNotificationAsync({
                  content: { title: "DayOS", body: "Test reminder" },
                  trigger: null,
                });
                report("Test requested. Check the notification shade.");
              } catch {
                report("Unable to send. Check Android notification settings.");
              }
            }}
          />
          <Type tone="sub">
            Manage sound and vibration in Android app settings. If alerts arrive
            late, check battery restrictions, quiet hours and notification
            channels. Reopen after a force-stop.
          </Type>
          <Button
            quiet
            label="Android notification settings"
            onPress={() =>
              Linking.openSettings().catch(() =>
                report("Open Settings → Apps → DayOS."),
              )
            }
          />
          <Type kind="section">Reminder preferences</Type>
          <Type tone="sub">
            Use local time in HH:mm. Leave a time blank to turn it off. Quiet
            hours delay alerts until they end.
          </Type>
          {options.map(([key, label]) => (
            <Field
              key={key}
              time
              label={label}
              value={d[key]}
              onChangeText={(v) => {
                set({ ...d, [key]: v });
                report("");
              }}
            />
          ))}
          <Type>Default for new events</Type>
          <Choices
            values={["Off", ...times]}
            value={d.lead}
            set={(lead) => set({ ...d, lead })}
          />
          <Button
            label="Save preferences"
            onPress={() => {
              const next = {
                ...d,
                morning: commitTime(d.morning),
                evening: commitTime(d.evening),
                overdue: commitTime(d.overdue),
                quiet_start: commitTime(d.quiet_start),
                quiet_end: commitTime(d.quiet_end),
              };
              set(next);
              try {
                configure(sql, next);
                refresh();
                report("Preferences saved.");
              } catch (e) {
                report(message(e));
              }
            }}
          />
          <Button
            quiet
            label="Android app settings"
            onPress={() =>
              Linking.openSettings().catch(() =>
                report("Open Android settings manually."),
              )
            }
          />
          <Type tone="sub">
            Android may delay reminders when exact alarms are unavailable or
            battery use is restricted.
          </Type>
        </>
      ) : section === "Upcoming" ? (
        <>
          {!list.length && <Type tone="sub">No upcoming reminders.</Type>}
          {list.map((j) => (
            <Button
              quiet
              key={j.id}
              label={
                j.kind +
                " · " +
                new Date(j.fire).toLocaleString("en-IN", { hour12 }) +
                " · " +
                j.state
              }
              onPress={() => editor("Notice", j.id)}
            />
          ))}
        </>
      ) : (
        <>
          <Type tone="sub">
            Scheduling and observed actions. A scheduled alert does not confirm
            delivery.
          </Type>
          {!log.length ? (
            <Type>No activity yet. Set a reminder to start.</Type>
          ) : (
            <>
              <Button
                label="Mark all as read"
                onPress={() => {
                  markRead(sql);
                  refresh();
                }}
              />
              <Button
                quiet
                label="Clear history"
                onPress={() =>
                  Alert.alert(
                    "Clear history?",
                    "Scheduled reminders stay active.",
                    [
                      { text: "Cancel" },
                      {
                        text: "Clear",
                        style: "destructive",
                        onPress: () => {
                          removeHistory(sql);
                          refresh();
                        },
                      },
                    ],
                  )
                }
              />
            </>
          )}
          {log.map((h, i) => (
            <View key={h.id} style={{ gap: 6 }}>
              {(i === 0 ||
                (localDay(new Date(log[i - 1]!.created)) ===
                  localDay(new Date()) &&
                  localDay(new Date(h.created)) !== localDay(new Date()))) && (
                <Type kind="section">
                  {localDay(new Date(h.created)) === localDay(new Date())
                    ? "Today"
                    : "Earlier"}
                </Type>
              )}
              <Button
                key={h.id}
                quiet
                label={
                  (h.seen ? "" : "Unread · ") +
                  h.kind +
                  " · " +
                  h.action +
                  " · " +
                  new Date(h.created).toLocaleString("en-IN", { hour12 })
                }
                onPress={() => {
                  markRead(sql, h.id);
                  refresh();
                  editor("Notice", h.job);
                }}
              />
              <Row>
                <Button
                  quiet
                  label={h.seen ? "Mark unread" : "Mark read"}
                  onPress={() => {
                    markRead(sql, h.id, !h.seen);
                    refresh();
                  }}
                />
                <Button
                  quiet
                  destructive
                  label="Delete"
                  onPress={() =>
                    Alert.alert(
                      "Delete history entry?",
                      "The reminder itself stays unchanged.",
                      [
                        { text: "Cancel" },
                        {
                          text: "Delete",
                          style: "destructive",
                          onPress: () => {
                            removeHistory(sql, h.id);
                            refresh();
                          },
                        },
                      ],
                    )
                  }
                />
              </Row>
            </View>
          ))}
        </>
      )}
    </>
  );
}
export function Review({ done }: { done: () => void }) {
  const { target, mode, initialDay, editor } = useSheet(),
    {
      c: { sql },
      p,
    } = useSession(),
    today = localDay(new Date());
  const j = mode === "Notice" && target ? lookup(sql, target) : null;
  if (mode === "Payment review" || j?.kind === "Payment") {
    const plan = plans(sql).find((x) => x.id === (j?.record ?? target));
    if (!plan) return <Type>Payment unavailable.</Type>;
    const due = j?.day ?? initialDay;
    return (
      <>
        {plan.due === due && plan.state === "Active" ? (
          <PaymentCard item={plan} />
        ) : (
          <>
            <Type>
              {plan.name} · {due}
            </Type>
            <Type tone="sub">
              {plan.state === "Active"
                ? "Current unpaid date " + plan.due
                : plan.state}
            </Type>
          </>
        )}
        {j && <Actions j={j} done={done} />}
      </>
    );
  }
  if (!j) return <Type>Reminder no longer available.</Type>;
  const goal =
    j.kind === "Goal" ? goals(sql, today).find((x) => x.id === j.record) : null;
  const budget =
    j.kind === "Budget"
      ? windows(sql, j.day.slice(0, 7), j.day).find((x) => x.id === j.record)
      : null;
  const event =
    j.kind === "Event"
      ? events(sql, "2199-12-31").find((x) => x.id === j.record)
      : null;
  const valid = current(sql, j);
  return (
    <>
      <Type>
        {j.kind} · {j.day}
      </Type>
      {j.kind === "Habit" && (
        <Button
          label="Open habit"
          onPress={() => editor("Habits", j.record, undefined, j.day)}
        />
      )}
      {j.kind === "Focus" && (
        <Button label="Open focus" onPress={() => editor("Focus", j.record)} />
      )}
      {goal && <GoalCard g={goal} />}
      {budget && (
        <Type>
          {budget.label || "Overall budget"} · {j.revision}% of{" "}
          {money(p.currency, budget.amount)}
        </Type>
      )}
      {event && (
        <Button label={event.title} onPress={() => editor("Event", event.id)} />
      )}
      {valid && j.kind === "Task" && (
        <>
          <Type kind="section">{task(sql, j.record).title}</Type>
          <Button
            quiet
            label="Open task"
            onPress={() => editor("Task", j.record)}
          />
          <Button
            label="Mark complete"
            onPress={() => {
              try {
                if (current(sql, j)) {
                  complete(sql, [j.record], true, today);
                  history(sql, j.id, "Completed");
                }
                done();
              } catch (e) {
                Alert.alert(message(e));
              }
            }}
          />
        </>
      )}
      {["Morning", "Evening", "Overdue"].includes(j.kind) && (
        <View style={{ gap: 8 }}>
          <Type kind="section">
            {j.kind === "Overdue" ? "Overdue tasks" : "Today’s tasks"}
          </Type>
          {tasks(sql, today, {
            view: j.kind === "Overdue" ? "Overdue" : "Today",
          }).map((t) => (
            <Button
              key={t.id}
              quiet
              label={t.title}
              onPress={() => editor("Task", t.id)}
            />
          ))}
        </View>
      )}
      {!valid && (
        <Type tone="sub">The source record has changed or closed.</Type>
      )}
      <Actions j={j} done={done} />
    </>
  );
}
function Actions({ j, done }: { j: Job; done: () => void }) {
  const now = useClock();
  const {
    c: { sql },
  } = useSession();
  if (!current(sql, j) || j.state === "Dismissed" || j.state === "Cancelled")
    return null;
  return (
    <Row>
      {j.fire <= now && (
        <Button
          quiet
          label="Snooze 10 min"
          onPress={() => {
            try {
              snooze(sql, j, Date.now());
              done();
            } catch (e) {
              Alert.alert(message(e));
            }
          }}
        />
      )}
      <Button
        quiet
        label="Dismiss"
        onPress={() => {
          dismiss(sql, j.id);
          done();
        }}
      />
    </Row>
  );
}
