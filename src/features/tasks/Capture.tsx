import { useRef, useState } from "react";
import { useSheet, useSession, localDay } from "../../core/session";
import { local } from "../../core/local";
import { blank, saveTask } from "../../core/tasks";
import { message } from "../../core/ledger";
import { plus } from "../../core/planning";
import { Button, Choices, Field, Type, Row } from "../../shared/ui";
import { saved } from "../../shared/feedback";

export function Capture() {
  const { c, p, refresh } = useSession(),
    { back, editor } = useSheet();
  const [title, set] = useState(""),
    [when, choose] = useState<"Inbox" | "Today" | "Tomorrow">("Today"),
    [error, warn] = useState("");
  const busy = useRef(false);
  function capture(details: boolean) {
    if (busy.current) return;
    const today = localDay(new Date()),
      due = when === "Inbox" ? "" : when === "Today" ? today : plus(today, 1);
    if (details) {
      editor("Task", undefined, undefined, due, undefined, { title });
      return;
    }
    if (!title.trim()) {
      warn("Enter a task title.");
      return;
    }
    busy.current = true;
    try {
      saveTask(
        c.sql,
        p.id,
        { ...blank(due), title, priority: local(c.sql).priority },
        today,
      );
    } catch (e) {
      busy.current = false;
      warn(message(e));
      return;
    }
    refresh();
    back();
    saved(when === "Inbox" ? "Saved to Inbox" : "Scheduled · " + when);
  }
  return (
    <>
      <Field
        label="Quick task"
        placeholder="What needs doing?"
        value={title}
        maxLength={4000}
        onChangeText={(v) => {
          set(v);
          warn("");
        }}
        returnKeyType="done"
        onSubmitEditing={() => capture(false)}
      />
      <Choices
        values={["Today", "Tomorrow", "Inbox"] as const}
        value={when}
        set={choose}
      />
      <Type kind="small" tone="sub">
        {when === "Today"
          ? "Appears on Today under Tasks."
          : when === "Inbox"
            ? "Unscheduled · Find it in Weekly review."
            : "Appears in tomorrow’s plan."}
      </Type>
      {!!error && <Type tone="accent">{error}</Type>}
      <Row>
        <Button label="Add task" onPress={() => capture(false)} />
        <Button quiet label="Details" onPress={() => capture(true)} />
      </Row>
    </>
  );
}
