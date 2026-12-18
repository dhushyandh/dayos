import { WritingField } from "../../shared/WriteAssist";
import { saved } from "../../shared/feedback";
import { useState, useRef, useEffect } from "react";
import { View, Alert, AppState } from "react-native";
import { StorageAccessFramework as SAF } from "expo-file-system/legacy";
import { useSession, useSheet, localDay } from "../../core/session";
import {
  newNote,
  readNote,
  saveNote,
  Note,
  references,
  toggleReference,
  protectedJournal,
  journal,
  saveJournal,
  moods,
  prompts,
  Journal,
  organise,
  moveNote,
} from "../../core/notes";
import { lines, exportText } from "../../core/markdown";
import { verify } from "../../core/device";
import { message } from "../../core/ledger";
import { Button, Type, Row, Field, Choices } from "../../shared/ui";
import { Attachments } from "../tasks/Editor";
import { Markdown } from "./Markdown";

type Props = { done: () => void; dirty: { current: boolean } };
function useWriting<T extends { updated: number }>(
  initial: T,
  write: (d: T) => T,
  dirtyRef: Props["dirty"],
) {
  const [d, set] = useState(initial),
    latest = useRef(initial),
    [error, warn] = useState("");
  useEffect(() => {
    dirtyRef.current = false;
    return () => {
      dirtyRef.current = false;
    };
  }, [dirtyRef]);
  function change(patch: Partial<T>) {
    const next = { ...latest.current, ...patch };
    try {
      const saved = write(next);
      latest.current = { ...next, updated: saved.updated };
      dirtyRef.current = false;
      warn("");
    } catch (e) {
      latest.current = next;
      dirtyRef.current = true;
      warn(message(e));
    }
    set(latest.current);
  }
  return { d, change, error };
}
function Status({
  error,
  saved,
  retry,
  done,
}: {
  error: string;
  saved: boolean;
  retry: () => void;
  done: () => void;
}) {
  return error ? (
    <>
      <Type tone="accent">Unsaved · {error}</Type>
      <Button label="Retry save" onPress={retry} />
      <Button
        quiet
        label="Discard unsaved changes"
        onPress={() =>
          Alert.alert(
            "Discard unsaved changes?",
            "The last successful save stays on this device.",
            [
              { text: "Keep editing" },
              { text: "Discard", style: "destructive", onPress: done },
            ],
          )
        }
      />
    </>
  ) : (
    <Row>
      <View style={{ flex: 1 }}>
        <Type tone="sub" kind="small">
          {saved ? "Saved on device" : "Start writing to autosave"}
        </Type>
      </View>
      <Button label="Done" onPress={done} />
    </Row>
  );
}
async function exportNote(note: Note, md: boolean) {
  try {
    const dir = await SAF.requestDirectoryPermissionsAsync();
    if (!dir.granted) return;
    const file = await SAF.createFileAsync(
      dir.directoryUri,
      (note.title.trim() || "DayOS-" + note.day)
        .replace(/[\\/:*?"<>|]/g, "-")
        .slice(0, 80) + (md ? ".md" : ".txt"),
      md ? "text/markdown" : "text/plain",
    );
    await SAF.writeAsStringAsync(file, exportText(note, md));
    saved("Note exported");
  } catch {
    Alert.alert("Could not export. Choose a writable folder.");
  }
}
function Connections({ id }: { id: string }) {
  const {
      c: { sql },
      refresh,
    } = useSession(),
    [group, choose] = useState<"task" | "project">("task"),
    [query, find] = useState(""),
    [limit, more] = useState(20);
  const rows = references(sql, id, group).filter((r) =>
    r.title.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <Choices
        values={["task", "project"] as const}
        value={group}
        set={(g) => {
          choose(g);
          find("");
        }}
      />
      <Field label="Find a task or project" value={query} onChangeText={find} />
      {!rows.length && <Type tone="sub">No matching records.</Type>}
      {rows.slice(0, limit).map((r) => (
        <Button
          key={r.id}
          label={(r.linked ? "Linked · " : "") + r.title}
          selected={!!r.linked}
          quiet={!r.linked}
          onPress={() => {
            try {
              toggleReference(sql, id, group, r.id);
              refresh();
            } catch (e) {
              Alert.alert(message(e));
            }
          }}
        />
      ))}
      {rows.length > limit && (
        <Button label="Show more" quiet onPress={() => more(limit + 20)} />
      )}
    </>
  );
}
export function NoteEditor({ dirty, done }: Props) {
  const {
      c: { sql },
    } = useSession(),
    target = useSheet((s) => s.target);
  const [initial] = useState(() =>
    target ? readNote(sql, target) : newNote(localDay(new Date())),
  );
  if (!initial || initial.trashed !== null)
    return (
      <>
        <Type>This note is unavailable. Check Trash.</Type>
        <Button label="Close" onPress={done} />
      </>
    );
  return <NoteWriting dirty={dirty} done={done} initial={initial} />;
}
function NoteWriting({ dirty, done, initial }: Props & { initial: Note }) {
  const {
    c: { sql },
    p,
  } = useSession();
  const { d, error, change } = useWriting(
    initial,
    (n) => saveNote(sql, p.id, n),
    dirty,
  );
  const editor = useSheet((s) => s.editor);
  const [tab, select] = useState("Write"),
    [tools, toggle] = useState(false);
  const cursor = useRef({ start: 0, end: 0 });

  const inserts: Record<string, string> = {
    Heading: "# Heading",
    Bold: "**text**",
    Italic: "*text*",
    Bullet: "- Item",
    Number: "1. Item",
    Checklist: "- [ ] Item",
    Quote: "> Quote",
    Code: "```\ncode\n```",
    Link: "[Link](https://)",
  };
  function insert(k: string) {
    const { start, end } = cursor.current,
      selected = d.body.slice(start, end),
      before = d.body.slice(0, start);
    const inline = ["Bold", "Italic", "Link"].includes(k);
    const value =
      (inline || !before || before.endsWith("\n") ? "" : "\n") +
      (selected
        ? inserts[k]!.replace(
            /Heading|Item|text|Quote|Link|code/,
            () => selected,
          )
        : inserts[k]!);
    cursor.current = { start: start + value.length, end: start + value.length };
    change({ body: before + value + d.body.slice(end) });
  }
  return (
    <>
      <Status
        saved={!!d.updated}
        error={error}
        retry={() => change({})}
        done={done}
      />
      <Choices
        values={["Write", "Preview", "Details"]}
        value={tab}
        set={select}
      />
      {tab === "Write" ? (
        <>
          <Field
            label="Title"
            value={d.title}
            onChangeText={(title) => change({ title })}
            maxLength={160}
          />
          <Row>
            <Button quiet label="Format" onPress={() => toggle(!tools)} />
            <Button
              quiet
              label="+ Checklist"
              onPress={() => insert("Checklist")}
            />
          </Row>
          {tools && (
            <Row>
              {Object.keys(inserts).map((k) => (
                <Button key={k} quiet label={k} onPress={() => insert(k)} />
              ))}
            </Row>
          )}
          <WritingField
            writing="Note"
            autosave
            label="Note · Markdown"
            multiline
            numberOfLines={9}
            textAlignVertical="top"
            placeholder="Write a thought…"
            value={d.body}
            onSelectionChange={(e) => {
              cursor.current = e.nativeEvent.selection;
            }}
            onChangeText={(body) => change({ body })}
          />
        </>
      ) : tab === "Preview" ? (
        <>
          <Type kind="section">{d.title || "Untitled note"}</Type>
          <Markdown text={d.body} change={(body) => change({ body })} />
        </>
      ) : !d.updated ? (
        <Type>Add a title or some text to save your note first.</Type>
      ) : (
        <>
          {!error && (
            <>
              <Button
                label="Create linked task"
                onPress={() =>
                  editor("Task", undefined, undefined, undefined, undefined, {
                    title: d.title || d.body.split("\n")[0]!.slice(0, 4000),
                    notes: [d.id],
                  })
                }
              />
              {lines(d.body)
                .filter(
                  (l) => l.type === "check" && !l.checked && l.value.trim(),
                )
                .map((l) => (
                  <Button
                    key={l.index}
                    quiet
                    label={"Task · " + l.value}
                    onPress={() =>
                      editor(
                        "Task",
                        undefined,
                        undefined,
                        undefined,
                        undefined,
                        { title: l.value.slice(0, 4000), notes: [d.id] },
                      )
                    }
                  />
                ))}
            </>
          )}
          <Row>
            <Button
              label={d.pinned ? "Unpin" : "Pin"}
              quiet={!d.pinned}
              onPress={() => change({ pinned: +!d.pinned })}
            />
            <Button
              label={d.favourite ? "Unfavourite" : "Favourite"}
              quiet={!d.favourite}
              onPress={() => change({ favourite: +!d.favourite })}
            />
          </Row>
          <Field
            label="Folder · type to create"
            value={d.folder}
            onChangeText={(folder) => change({ folder })}
            maxLength={80}
          />
          <Row>
            {organise(sql)
              .folders.filter((x) => x !== d.folder)
              .map((f) => (
                <Button
                  key={f}
                  label={f}
                  quiet
                  onPress={() => change({ folder: f })}
                />
              ))}
          </Row>
          <Field
            label="Tags · comma separated"
            value={d.tags}
            onChangeText={(tags) => change({ tags })}
            maxLength={400}
          />
          <Type kind="section">Attachments</Type>
          <Attachments id={d.id} note />
          <Type kind="section">Linked records</Type>
          <Connections id={d.id} />
          <Type kind="section">Export</Type>
          <Type kind="small" tone="sub">
            Exports are readable outside DayOS. Attachments stay in the app.
          </Type>
          <Row>
            {["Markdown", "Plain text"].map((x) => (
              <Button
                key={x}
                label={x}
                quiet
                onPress={() => exportNote(d, x === "Markdown")}
              />
            ))}
          </Row>
          {!error && (
            <Row>
              {([d.archived ? "Unarchive" : "Archive", "Trash"] as const).map(
                (op) => (
                  <Button
                    key={op}
                    label={op}
                    quiet
                    onPress={() => {
                      try {
                        moveNote(sql, d, op);
                        done();
                      } catch (e) {
                        Alert.alert(message(e));
                      }
                    }}
                  />
                ),
              )}
            </Row>
          )}
        </>
      )}
    </>
  );
}
export function JournalEditor(props: Props) {
  const {
      c: { sql },
    } = useSession(),
    { initialDay, show } = useSheet();
  const [open, unlock] = useState(() => !protectedJournal(sql));
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background" && protectedJournal(sql)) show(null);
    });
    return () => sub.remove();
  }, [sql, show]);
  if (!open)
    return (
      <>
        <Button
          label="Unlock journal"
          onPress={async () => {
            try {
              if (await verify()) unlock(true);
              else Alert.alert("Authentication required.");
            } catch {
              Alert.alert("Biometrics unavailable.");
            }
          }}
        />
        <Button quiet label="Close" onPress={props.done} />
      </>
    );
  return <Writing {...props} day={initialDay || localDay(new Date())} />;
}
function Writing({ day, dirty, done }: Props & { day: string }) {
  const {
      c: { sql },
    } = useSession(),
    [initial] = useState(() => journal(sql, day)),
    [preview, toggle] = useState(false);
  const { d, error, change } = useWriting<Journal>(
    initial,
    (n) => saveJournal(sql, n),
    dirty,
  );
  return (
    <>
      <Type kind="section">{day}</Type>
      <Status
        saved={!!d.updated}
        error={error}
        retry={() => change({})}
        done={done}
      />
      <Type>Mood</Type>
      <Choices
        values={moods}
        value={d.mood}
        set={(mood) => change({ mood: d.mood === mood ? "" : mood })}
      />
      <Button
        quiet
        label={preview ? "Write" : "Preview Markdown"}
        onPress={() => toggle(!preview)}
      />
      {(Object.keys(prompts) as (keyof typeof prompts)[]).map((k) =>
        preview ? (
          <View key={k}>
            <Type kind="section">{prompts[k]}</Type>
            <Markdown text={d[k]} change={(v) => change({ [k]: v })} />
          </View>
        ) : (
          <WritingField
            writing="Journal"
            autosave
            key={k}
            label={prompts[k]}
            multiline
            value={d[k]}
            onChangeText={(v) => change({ [k]: v })}
          />
        ),
      )}
    </>
  );
}
