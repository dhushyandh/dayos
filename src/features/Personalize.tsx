import { homeWidgets } from "../core/dashboard";
import { useClock } from "../shared/useClock";
import { LogoPicker } from "../shared/Brand";
import { local, saveLocal } from "../core/local";
import { useState } from "react";
import { Alert, View } from "react-native";
import {
  appearance,
  customize,
  widgets,
  accents,
  Appearance,
  clockText,
} from "../core/appearance";
import { useSession, useSheet, localDay } from "../core/session";
import { ModuleChoice } from "./Setup";
import { themes } from "../core/schema";
import { appearances, setAppearance } from "../core/habits";
import { display, preferences, insights } from "../core/focus";
import { goals, contribute } from "../core/planning";
import { message } from "../core/ledger";
import {
  FormGroup,
  FieldLabel,
  Button,
  Type,
  Choices,
  Row,
  Field,
  useStyle,
} from "../shared/ui";
export function Personalize() {
  const {
      p,
      c: { sql },
      refresh,
      edit,
    } = useSession(),
    d = appearance(sql),
    order = homeWidgets(sql, d, p.modules);
  function change(part: Partial<Appearance>) {
    try {
      customize(sql, { ...d, ...part });
      refresh();
    } catch {
      Alert.alert("Preferences could not be saved.");
    }
  }
  function move(i: number, n: number) {
    const list = [...order];
    list.splice(i + n, 0, ...list.splice(i, 1));
    change({ widgets: list });
  }
  return (
    <>
      <LogoPicker
        value={local(sql).logo}
        select={(logo) => {
          try {
            saveLocal(sql, { ...local(sql), logo });
            refresh();
          } catch {
            Alert.alert("Could not save your logo.");
          }
        }}
      />
      <FormGroup>
        <Type kind="section">Display</Type>
        <FieldLabel>Theme</FieldLabel>
        <Choices
          values={themes}
          value={p.theme}
          set={(theme) => edit({ ...p, theme })}
        />
        <FieldLabel>Accent</FieldLabel>
        <Choices
          tones={["clay", "sage", "sky", "lavender", "sub"]}
          values={accents}
          value={d.accent}
          set={(accent) => change({ accent })}
        />
        <FieldLabel>Spacing</FieldLabel>
        <Choices
          values={["Airy", "Compact"] as const}
          value={d.density}
          set={(density) => change({ density })}
        />
        <FieldLabel>Motion</FieldLabel>
        <Choices
          values={["System", "Reduced"] as const}
          value={d.motion}
          set={(motion) => change({ motion })}
        />
        <FieldLabel>Account balances</FieldLabel>
        <Choices
          values={["Visible", "Hidden"] as const}
          value={d.balances}
          set={(balances) => change({ balances })}
        />
      </FormGroup>
      <FormGroup>
        <Type kind="section">Calendar & habits</Type>
        <FieldLabel>Week starts</FieldLabel>
        <Choices
          values={["Monday", "Sunday"] as const}
          value={d.first_day}
          set={(first_day) => change({ first_day })}
        />
        <FieldLabel>Display time</FieldLabel>
        <Choices
          values={["12-hour", "24-hour"] as const}
          value={d.clock}
          set={(clock) => change({ clock })}
        />
        <Type tone="sub">Enter schedule times in 24-hour format.</Type>
        <FieldLabel>Habit streaks</FieldLabel>
        <Choices
          values={appearances}
          value={preferences(sql).appearance}
          set={(v) => {
            setAppearance(sql, v);
            refresh();
          }}
        />
      </FormGroup>
      <Type kind="section">Today widgets</Type>
      {!d.widgets && (
        <>
          <Type tone="sub">Modules in the original layout</Type>
          <ModuleChoice
            value={p.modules}
            set={(modules) => edit({ ...p, modules })}
          />
        </>
      )}
      <Type tone="sub">
        By default, new records can add sections to Today. Select widgets to
        customize your order.
      </Type>
      <Choices
        values={widgets}
        value={order}
        set={(w) =>
          change({
            widgets: order.includes(w)
              ? order.filter((x) => x !== w)
              : [...order, w],
          })
        }
      />
      {order.map((w, i) => (
        <Row key={w}>
          <View style={{ flex: 1 }}>
            <Type>
              {i + 1}. {w}
            </Type>
          </View>
          <Button
            quiet
            accessibilityLabel={"Move " + w + " up"}
            label="Up"
            disabled={!i}
            onPress={() => move(i, -1)}
          />
          <Button
            quiet
            accessibilityLabel={"Move " + w + " down"}
            label="Down"
            disabled={i === order.length - 1}
            onPress={() => move(i, 1)}
          />
        </Row>
      ))}
      <Button
        quiet
        label="Use original module order"
        onPress={() => change({ widgets: null })}
      />
    </>
  );
}
export function Savings({ done }: { done: () => void }) {
  const {
      c: { sql },
      p,
    } = useSession(),
    day = localDay(new Date()),
    list = goals(sql, day).filter((g) => !g.archived && g.remaining > 0n);
  const [id, select] = useState(list[0]?.id),
    [raw, type] = useState(""),
    [error, warn] = useState("");
  if (!list.length)
    return <Type>Create an active savings goal in Finance → Plans first.</Type>;
  return (
    <>
      {list.map((g) => (
        <Button
          key={g.id}
          quiet={g.id !== id}
          selected={g.id === id}
          label={g.name + " · " + g.wallet}
          onPress={() => select(g.id)}
        />
      ))}
      <Field
        label={"Contribution · " + p.currency}
        keyboardType="decimal-pad"
        value={raw}
        onChangeText={type}
      />
      {!!error && <Type tone="accent">{error}</Type>}
      <Button
        label="Set aside"
        onPress={() => {
          try {
            contribute(sql, id!, raw, false, day);
            done();
          } catch (e) {
            warn(message(e));
          }
        }}
      />
    </>
  );
}
export function Extra({ name, day }: { name: string; day: string }) {
  const now = useClock();
  const {
      c: { sql },
    } = useSession(),
    { show, editor } = useSheet(),
    style = useStyle();
  if (name === "Review")
    return (
      <Button
        quiet
        label="Review today in your journal"
        onPress={() => show("Journal")}
      />
    );
  if (name === "Focus")
    return (
      <Button
        quiet
        label={"Focus today · " + display(insights(sql, day).today.ms)}
        onPress={() => show("Focus")}
      />
    );
  if (name === "Savings")
    return (
      <>
        <Type kind="section">Savings</Type>
        {goals(sql, day).map((g) => (
          <Type key={g.id}>
            {g.name} · {String(g.width)}%
          </Type>
        ))}
        <Button
          quiet
          label="Savings contribution"
          onPress={() => show("Savings contribution")}
        />
      </>
    );
  if (name === "Reminders") {
    const jobs = sql.getAllSync<{ id: string; kind: string; fire: number }>(
      "SELECT id,kind,fire FROM notification_jobs WHERE state IN ('Scheduled','Pending') AND fire>? ORDER BY fire LIMIT 4",
      now,
    );
    return (
      <>
        <Type kind="section">Upcoming reminders</Type>
        {!jobs.length && <Type tone="sub">No scheduled reminders.</Type>}
        {jobs.map((j) => (
          <Button
            key={j.id}
            quiet
            label={
              j.kind +
              " · " +
              localDay(new Date(j.fire)) +
              " · " +
              clockText(
                new Date(j.fire).toTimeString().slice(0, 5),
                style.clock,
              )
            }
            onPress={() => editor("Notice", j.id)}
          />
        ))}
      </>
    );
  }
  const projects = sql.getAllSync<{
    id: string;
    name: string;
    deadline: string;
  }>(
    "SELECT id,name,deadline FROM projects WHERE status<>'Finished' AND deadline<>'' ORDER BY deadline LIMIT 4",
  );
  return (
    <>
      <Type kind="section">Project deadlines</Type>
      {!projects.length && <Type tone="sub">No deadlines yet.</Type>}
      {projects.map((r) => (
        <Button
          quiet
          key={r.id}
          label={r.deadline + " · " + r.name}
          onPress={() => editor("Project", r.id)}
        />
      ))}
    </>
  );
}
