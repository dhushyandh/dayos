import { WritingField } from "../../shared/WriteAssist";
import { Check, ListChecks, SquareCheck } from "lucide-react-native";
import { saved } from "../../shared/feedback";
import { local } from "../../core/local";
import {
  StorageAccessFramework as SAF,
  EncodingType,
} from "expo-file-system/legacy";
import { attachWork } from "../../core/work";
import { attachNote, noteLabels } from "../../core/notes";
import { commitTime } from "../../core/timeInput";
import { useState, useRef } from "react";
import { Alert, Image, View } from "react-native";
import { randomUUID } from "expo-crypto";
import { getDocumentAsync } from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import { useSession, useSheet, localDay } from "../../core/session";
import { message, money } from "../../core/ledger";
import { reminders } from "../../core/device";
import { plus } from "../../core/planning";
import {
  attach,
  blank,
  readDraft,
  task,
  savePlannedTask,
  suggestedReminder,
  phases,
  levels,
  rules,
  projects,
  projectDraft,
  saveProject,
  kinds,
  stages,
  icons,
  colours,
  Draft,
  ProjectDraft,
} from "../../core/tasks";
import {
  FormGroup,
  OptionRow,
  Dropdown,
  FieldLabel,
  Button,
  Choices,
  Field,
  Row,
  Type,
} from "../../shared/ui";

export function Links({
  label,
  rows,
  value,
  set,
}: {
  label: string;
  rows: { id: string; title: string }[];
  value: string[];
  set: (v: string[]) => void;
}) {
  const [open, toggle] = useState(false),
    [query, search] = useState(""),
    [limit, show] = useState(40);
  const matches = open
    ? rows.filter((r) => r.title.toLowerCase().includes(query.toLowerCase()))
    : [];
  return (
    <>
      <Button
        quiet
        label={label + " · " + value.length + (open ? "  −" : "  +")}
        onPress={() => toggle(!open)}
      />
      {open && (
        <>
          {rows.length > 8 && (
            <Field
              label="Find a record"
              value={query}
              onChangeText={(text) => {
                search(text);
                show(40);
              }}
            />
          )}
          {!rows.length && <Type tone="sub">No records available.</Type>}
          {rows.length > 0 && !matches.length && (
            <Type tone="sub">No matches.</Type>
          )}
          {matches.slice(0, limit).map((r) => (
            <Button
              key={r.id}
              label={r.title.slice(0, 100)}
              quiet={!value.includes(r.id)}
              selected={value.includes(r.id)}
              onPress={() =>
                set(
                  value.includes(r.id)
                    ? value.filter((x) => x !== r.id)
                    : [...value, r.id],
                )
              }
            />
          ))}
          {matches.length > limit && (
            <Button quiet label="Show more" onPress={() => show(limit + 40)} />
          )}
        </>
      )}
    </>
  );
}
export function Notes({
  ids,
  set,
}: {
  ids: string[];
  set: (ids: string[]) => void;
}) {
  const {
    c: { sql },
  } = useSession();
  return (
    <Links
      label="Linked notes"
      value={ids}
      set={set}
      rows={noteLabels(sql).map((n) => ({ id: n.id, title: n.body }))}
    />
  );
}
export function Attachments({
  id,
  note = false,
  work = false,
}: {
  id: string;
  note?: boolean;
  work?: boolean;
}) {
  const { c, refresh } = useSession(),
    [preview, show] = useState<{ mime: string; content: string }>();
  const table = work ? "work_files" : note ? "note_files" : "task_files",
    owner = work ? "project" : note ? "note" : "task";
  const files = c.sql.getAllSync<{ id: string; name: string }>(
    `SELECT id,name FROM ${table} WHERE ${owner}=? ORDER BY created`,
    id,
  );
  async function add() {
    try {
      const result = await getDocumentAsync({
        type: [
          ...(work ? ["application/pdf"] : []),
          "image/png",
          "image/jpeg",
          "text/plain",
        ],
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const a = result.assets[0]!,
        file = new File(a.uri);
      try {
        if (file.size > 1048576) {
          Alert.alert("Choose a file under 1 MB.");
          return;
        }
        const content =
          a.mimeType === "text/plain" ? await file.text() : await file.base64();
        (work ? attachWork : note ? attachNote : attach)(
          c.sql,
          id,
          a.name,
          a.mimeType ?? "",
          content,
        );
        refresh();
      } finally {
        const cache = Paths.cache.uri;
        if (
          file.exists &&
          file.uri.startsWith(cache.endsWith("/") ? cache : cache + "/")
        )
          file.delete();
      }
    } catch {
      Alert.alert(
        "Could not attach file",
        work
          ? "Choose a PDF, JPEG, PNG or text file up to 1 MB."
          : "Choose a JPEG, PNG or plain text file up to 1 MB.",
      );
    }
  }
  return (
    <View style={{ gap: 8 }}>
      <Button
        quiet
        label={
          work
            ? "Attach PDF, image or text · 1 MB"
            : "Attach image or text · 1 MB"
        }
        onPress={add}
      />
      {files.map((f) => (
        <View key={f.id} style={{ gap: 4 }}>
          <Button
            quiet
            label={f.name}
            onPress={async () => {
              if (work) {
                const pdf = c.sql.getFirstSync<{ content: string }>(
                  "SELECT content FROM work_files WHERE id=? AND mime='application/pdf'",
                  f.id,
                );
                if (pdf) {
                  try {
                    const folder = await SAF.requestDirectoryPermissionsAsync();
                    if (!folder.granted) return;
                    const uri = await SAF.createFileAsync(
                      folder.directoryUri,
                      f.name.replace(/[^a-z0-9._ -]/gi, "_"),
                      "application/pdf",
                    );
                    await SAF.writeAsStringAsync(uri, pdf.content, {
                      encoding: EncodingType.Base64,
                    });
                    saved("PDF exported");
                  } catch {
                    Alert.alert("Could not export PDF.");
                  }
                  return;
                }
              }
              show(
                c.sql.getFirstSync<{ mime: string; content: string }>(
                  `SELECT mime,content FROM ${table} WHERE id=?`,
                  f.id,
                ) ?? undefined,
              );
            }}
          />
          <Button
            quiet
            destructive
            label="Remove attachment"
            onPress={() =>
              Alert.alert("Remove attachment?", f.name, [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Remove",
                  style: "destructive",
                  onPress: () => {
                    try {
                      c.sql.runSync(
                        `DELETE FROM ${table} WHERE id=? AND ${owner}=?`,
                        f.id,
                        id,
                      );
                      show(undefined);
                      refresh();
                    } catch {
                      Alert.alert("Could not remove attachment.");
                    }
                  },
                },
              ])
            }
          />
        </View>
      ))}
      {preview && (
        <>
          {preview.mime === "text/plain" ? (
            <Type>{preview.content}</Type>
          ) : (
            <Image
              source={{
                uri: "data:" + preview.mime + ";base64," + preview.content,
              }}
              resizeMode="contain"
              style={{ width: "100%", height: 200 }}
            />
          )}
          <Button quiet label="Close preview" onPress={() => show(undefined)} />
        </>
      )}
    </View>
  );
}
export function TaskForm({ done }: { done: () => void }) {
  const { c, p } = useSession(),
    { target, initialProject, initialDay, seed } = useSheet(),
    today = localDay(new Date());
  const [d, set] = useState<Draft>(() =>
    target
      ? readDraft(c.sql, task(c.sql, target))
      : {
          ...blank(initialDay ?? today, initialProject),
          ...seed,
          priority: seed?.priority ?? local(c.sql).priority,
        },
  );
  const { step, openStep, back: goBack } = useSheet(),
    [error, warn] = useState(""),
    saving = useRef(false);
  const options = projects(c.sql);
  function change(v: Partial<Draft>) {
    set((x) => ({ ...x, ...v }));
    warn("");
  }
  function due(day: string) {
    change({
      due: day,
      status: day && d.status === "Inbox" ? "To do" : d.status,
    });
  }
  function submit() {
    if (saving.current) return;
    saving.current = true;
    const next = { ...d, remind: commitTime(d.remind) };
    if (next.remind !== d.remind) set(next);
    try {
      savePlannedTask(c.sql, p.id, next, target);
    } catch (e) {
      saving.current = false;
      warn(message(e));
      return;
    }
    saved(
      !next.due
        ? "Saved to Inbox"
        : next.due === today
          ? "Saved to Today · Tasks"
          : "Task saved · " + next.due,
    );
    done();
  }
  if (step)
    return (
      <>
        <WritingField
          writing="Task description"
          label="Description"
          multiline
          value={d.description}
          onChangeText={(description) => change({ description })}
        />
        <Dropdown
          label="Status"
          values={phases}
          value={d.status}
          set={(status) =>
            status === "Inbox"
              ? change({ status, due: "", repeat: "Never", remind: "" })
              : change({ status })
          }
        />
        <Dropdown
          label="Project"
          values={["", ...options.map((o) => o.id)]}
          nameOf={(id) => options.find((o) => o.id === id)?.name ?? "None"}
          value={d.project}
          set={(project) => change({ project })}
        />
        {!options.length && (
          <Type kind="small" tone="sub">
            Create a project from Planner or Quick add.
          </Type>
        )}
        <Field
          label="Labels · comma separated"
          value={d.labels}
          placeholder="Study, client"
          onChangeText={(labels) => change({ labels })}
        />
        <Field
          label="Start date · DD-MM-YYYY"
          value={d.start}
          onChangeText={(start) => change({ start })}
        />
        <Field
          label="Estimated minutes"
          keyboardType="number-pad"
          maxLength={5}
          value={d.minutes}
          onChangeText={(minutes) => change({ minutes })}
        />
        <Dropdown
          label="Repeat after completion"
          values={rules}
          value={d.repeat}
          set={(repeat) => change({ repeat })}
        />
        <Type kind="section">Checklist</Type>
        {d.steps.map((s, i) => (
          <View key={s.id} style={{ gap: 4 }}>
            <Field
              label={"Step " + (i + 1)}
              value={s.title}
              onChangeText={(title) =>
                change({
                  steps: d.steps.map((v, j) => (j === i ? { ...v, title } : v)),
                })
              }
            />
            <Row>
              <Button
                quiet={!s.done}
                label={s.done ? "Done" : "Mark done"}
                onPress={() =>
                  change({
                    steps: d.steps.map((v, j) =>
                      j === i ? { ...v, done: !v.done } : v,
                    ),
                  })
                }
              />
              <Button
                quiet
                label="Remove"
                onPress={() =>
                  change({ steps: d.steps.filter((_, j) => j !== i) })
                }
              />
            </Row>
          </View>
        ))}
        <Button
          quiet
          label="+ Add step"
          onPress={() =>
            change({
              steps: [...d.steps, { id: randomUUID(), title: "", done: false }],
            })
          }
        />
        <Notes ids={d.notes} set={(notes) => change({ notes })} />
        <Button label="Done" onPress={() => goBack()} />
      </>
    );
  return (
    <>
      <FormGroup>
        <Field
          label="Task title"
          icon={SquareCheck}
          emphasis="title"
          placeholder="What needs doing?"
          autoFocus={!target}
          multiline
          maxLength={4000}
          value={d.title}
          onChangeText={(title) => change({ title })}
        />
      </FormGroup>
      <FormGroup>
        <View style={{ gap: 9 }}>
          <FieldLabel>Schedule</FieldLabel>
          <Choices
            values={["Today", "Tomorrow", "Inbox"]}
            value={
              d.due === today
                ? "Today"
                : d.due === plus(today, 1)
                  ? "Tomorrow"
                  : d.status === "Inbox"
                    ? "Inbox"
                    : ""
            }
            set={(v) =>
              v === "Inbox"
                ? change({
                    status: "Inbox",
                    due: "",
                    repeat: "Never",
                    remind: "",
                  })
                : due(v === "Today" ? today : plus(today, 1))
            }
          />
        </View>
        <Field
          label="Due date · DD-MM-YYYY"
          value={d.due}
          onChangeText={due}
          placeholder="No date"
        />
        {d.remind ? (
          <>
            <Field
              label="Due-day reminder · HH:MM"
              value={d.remind}
              onChangeText={(remind) => change({ remind })}
            />
            <Button
              quiet
              label="Remove reminder"
              onPress={() => change({ remind: "" })}
            />
          </>
        ) : (
          <Button
            quiet
            label={d.due ? "Add reminder" : "Choose a date for a reminder"}
            disabled={!d.due}
            onPress={async () => {
              try {
                if (await reminders()) {
                  const time = suggestedReminder(d.due);
                  if (!time)
                    return warn("Choose a later date for this reminder.");
                  change({ remind: time });
                  return;
                }
              } catch {}
              warn("Enable notifications in Android settings first.");
            }}
          />
        )}
        <View style={{ gap: 9 }}>
          <FieldLabel>Priority</FieldLabel>
          <Choices
            tones={["sage", "sky", "clay", "accent"]}
            values={levels}
            value={d.priority}
            set={(priority) => change({ priority })}
          />
        </View>
      </FormGroup>
      <OptionRow
        icon={ListChecks}
        detail={[
          options.find((x) => x.id === d.project)?.name,
          d.steps.length ? d.steps.length + " steps" : "",
          d.remind,
        ]
          .filter(Boolean)
          .join(" · ")}
        label="Project, checklist & more"
        onPress={() => openStep("Task options")}
      />
      {!!error && <Type tone="accent">{error}</Type>}
      <Button
        icon={Check}
        label={target ? "Save changes" : "Save task"}
        onPress={submit}
      />
    </>
  );
}
export function ProjectForm({ done }: { done: () => void }) {
  const { c, p } = useSession(),
    { target } = useSheet();
  const [d, set] = useState<ProjectDraft>(() =>
    target
      ? projectDraft(
          c.sql,
          projects(c.sql).find((x) => x.id === target)!,
        )
      : {
          name: "",
          description: "",
          kind: "Personal",
          status: "Active",
          priority: "Normal",
          deadline: "",
          colour: "Clay",
          icon: "Folder",
          notes: [],
          transactions: [],
        },
  );
  const [error, warn] = useState("");
  function change(v: Partial<ProjectDraft>) {
    set({ ...d, ...v });
    warn("");
  }
  const rows = c.sql.getAllSync<{
    id: string;
    description: string;
    kind: string;
    amount: number;
    day: string;
  }>(
    `SELECT id,description,kind,amount,day FROM ledger WHERE NOT EXISTS(SELECT 1 FROM project_ledger WHERE entry=ledger.id AND project<>?) ORDER BY day DESC,created DESC`,
    target ?? "",
  );
  return (
    <>
      <Field
        label="Project name"
        maxLength={80}
        value={d.name}
        onChangeText={(name) => change({ name })}
      />
      <WritingField
        writing="Project description"
        label="Description"
        multiline
        value={d.description}
        onChangeText={(description) => change({ description })}
      />
      <Dropdown
        label="Project type"
        values={kinds}
        value={d.kind}
        set={(kind) => change({ kind })}
      />
      <Dropdown
        label="Status"
        values={stages}
        value={d.status}
        set={(status) => change({ status })}
      />
      <Field
        label="Deadline · DD-MM-YYYY"
        value={d.deadline}
        onChangeText={(deadline) => change({ deadline })}
      />
      <Type kind="small">Priority</Type>
      <Choices
        values={levels}
        value={d.priority}
        set={(priority) => change({ priority })}
      />
      <Type kind="small">Colour and icon</Type>
      <Choices
        values={colours}
        value={d.colour}
        set={(colour) => change({ colour })}
      />
      <Choices values={icons} value={d.icon} set={(icon) => change({ icon })} />
      <Notes ids={d.notes} set={(notes) => change({ notes })} />
      <Links
        label="Linked transactions"
        rows={rows.map((x) => ({
          id: x.id,
          title:
            x.day +
            " · " +
            x.kind +
            " · " +
            money(p.currency, x.amount) +
            " " +
            x.description,
        }))}
        value={d.transactions}
        set={(transactions) => change({ transactions })}
      />
      {!!error && <Type tone="accent">{error}</Type>}
      <Button
        label={target ? "Save changes" : "Save project"}
        onPress={() => {
          try {
            saveProject(c.sql, d, target);
            done();
          } catch (e) {
            warn(message(e));
          }
        }}
      />
    </>
  );
}
