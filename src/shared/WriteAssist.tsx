import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import {
  ActivityIndicator,
  AppState,
  Keyboard,
  Pressable,
  View,
} from "react-native";
import { Sparkles } from "lucide-react-native";
import {
  actions,
  languages,
  maxInput,
  validAccessCode,
  tones,
  type WritingRequest,
} from "../../backend/contract";
import type { Local } from "../core/local";
import {
  clearWriteAccess,
  editText,
  errors,
  readWriteAccess,
  saveWriteAccess,
  suggest,
  type Range,
} from "../core/writing";
import { Button, Dropdown, Field, FormGroup, Row, Type, useColors } from "./ui";

type Prefs = Pick<Local, "writeEnabled" | "writeLanguage" | "writeTone">;
export const WritingPreferences = createContext<Prefs | null>(null);
type Props = ComponentProps<typeof Field> & {
  writing?: WritingRequest["context"];
  autosave?: boolean;
};
export function WritingField({ writing, autosave, ...props }: Props) {
  const prefs = useContext(WritingPreferences);
  if (!prefs?.writeEnabled || !writing || props.editable === false)
    return <Field {...props} />;
  return (
    <Enabled
      field={props}
      prefs={prefs}
      context={writing}
      autosave={autosave}
    />
  );
}
function Enabled({
  field,
  prefs,
  context,
  autosave,
}: {
  field: ComponentProps<typeof Field>;
  prefs: Prefs;
  context: WritingRequest["context"];
  autosave?: boolean;
}) {
  const colors = useColors();
  const cursor = useRef<Range | null>(null);
  const [selection, open] = useState<Range | null>(null);
  const raw = field.value ?? "";
  // Never include the internal meeting link in the selection or replacement.
  const body =
    context === "Task description"
      ? raw.replace(/\ndayos-event:[^\n]+$/, "")
      : raw;
  function close() {
    open(null);
  }
  return (
    <>
      <Field
        {...field}
        editable={!selection}
        onSelectionChange={(e) => {
          cursor.current = e.nativeEvent.selection;
          field.onSelectionChange?.(e);
        }}
        accessory={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={"Write Assist · " + field.label}
            accessibilityState={{ expanded: !!selection }}
            style={{
              minWidth: 44,
              minHeight: 48,
              alignItems: "center",
              justifyContent: "center",
            }}
            onPress={() => {
              if (selection) return close();
              const n = body.length;
              const range = cursor.current ?? { start: n, end: n };
              open({
                start: Math.min(n, range.start),
                end: Math.min(n, range.end),
              });
              Keyboard.dismiss();
            }}
          >
            <Sparkles size={20} color={colors.accent} />
          </Pressable>
        }
      />
      {selection && (
        <Panel
          {...{ prefs, context, body, selection, close, autosave }}
          limit={field.maxLength}
          apply={(next) => {
            close();
            cursor.current = null;
            field.onChangeText?.(next + raw.slice(body.length));
          }}
        />
      )}
    </>
  );
}
function Panel({
  prefs,
  context,
  body,
  selection,
  close,
  apply,
  limit,
  autosave,
}: {
  prefs: Prefs;
  context: WritingRequest["context"];
  body: string;
  selection: Range;
  close: () => void;
  apply: (v: string) => void;
  limit?: number;
  autosave?: boolean;
}) {
  const [original] = useState(body),
    [range, setRange] = useState(selection);
  const [input, setInput] = useState(() =>
    body.slice(selection.start, selection.end),
  );
  const [action, setAction] = useState<WritingRequest["action"]>(
    input ? "Improve" : "Generate",
  );
  const [language, setLanguage] = useState(prefs.writeLanguage),
    [tone, setTone] = useState(prefs.writeTone);
  const [loading, busy] = useState(false),
    [error, warn] = useState(""),
    [preview, show] = useState("");
  const current = useRef<AbortController | null>(null);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        current.current?.abort();
        close();
      }
    });
    return () => {
      sub.remove();
    };
  }, [close]);
  useEffect(() => () => current.current?.abort(), []);
  async function generate() {
    if (current.current || original !== body) return;
    const controller = new AbortController();
    current.current = controller;
    const timeout = setTimeout(() => {
      if (controller.signal.aborted) return;
      controller.abort();
      current.current = null;
      busy(false);
      warn(errors.offline);
    }, 22000);
    busy(true);
    warn("");
    try {
      const result = await suggest(
        { text: input, context, language, tone, action },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if ("error" in result) warn(result.error);
      else show(result.text);
    } finally {
      clearTimeout(timeout);
      if (current.current === controller) {
        current.current = null;
        busy(false);
      }
    }
  }
  function accept(mode: "Replace" | "Insert") {
    if (original !== body || loading) return;
    const value = editText(body, range, preview, mode, limit);
    if (value === null) {
      warn("The suggestion exceeds this field’s limit. Try Shorten.");
      return;
    }
    apply(value);
  }
  return (
    <FormGroup>
      <Row>
        <Type kind="section">Write Assist</Type>
        <Button
          quiet
          label="Cancel"
          onPress={() => {
            current.current?.abort();
            close();
          }}
        />
      </Row>
      {original !== body ? (
        <Type tone="accent">Your text changed. Close and select it again.</Type>
      ) : (
        <>
          {!preview && !loading ? (
            <>
              <Dropdown
                label="Writing task"
                values={actions}
                value={action}
                set={setAction}
              />
              {["Email", "Career introduction", "Client message"].includes(
                context,
              ) && (
                <Type kind="small">
                  {context} draft · Nothing will be sent to a recipient.
                </Type>
              )}
              <Field
                label="Text to send"
                multiline
                value={input}
                placeholder="Enter keywords or paste a passage"
                onChangeText={(v) => {
                  setInput(v);
                  warn("");
                }}
              />
              {body.length > 0 && (
                <Button
                  quiet
                  label="Select whole field"
                  onPress={() => {
                    setInput(body);
                    setRange({ start: 0, end: body.length });
                    if (body.trim().split(/\s+/).length <= 6)
                      setAction("Generate");
                    warn("");
                  }}
                />
              )}
              <Type kind="small" tone="sub">
                {input.length} / {maxInput} characters ·{" "}
                {range.end - range.start} selected in the original
              </Type>
              <Dropdown
                label="Output language"
                values={languages}
                value={language}
                set={setLanguage}
              />
              {!["Professional", "Casual"].includes(action) && (
                <Dropdown
                  label="Tone"
                  values={tones}
                  value={tone}
                  set={setTone}
                />
              )}
            </>
          ) : (
            <>
              <Type kind="label">Text to send</Type>
              <Type>{input}</Type>
              <Type kind="small">
                {action} · {language} · {context}
              </Type>
            </>
          )}
          <Type kind="small" tone="sub">
            By tapping {preview ? "Regenerate" : "Send to Gemini"}, you agree to
            send the text above, field type, task, language and tone through
            DayOS to Google Gemini. Avoid sensitive information.
          </Type>
          {!!error && <Type tone="accent">{error}</Type>}
          {loading ? (
            <View accessibilityLiveRegion="polite">
              <ActivityIndicator />
              <Type>Writing…</Type>
            </View>
          ) : preview ? (
            <>
              <Type kind="section">Preview</Type>
              <Type>{preview}</Type>
              <Type kind="small">
                {range.start === range.end
                  ? "Insert at the cursor."
                  : "Replace selected text or insert after it."}
                {autosave
                  ? " Applying a suggestion saves the change on this device."
                  : ""}
              </Type>
              <Row>
                {range.end > range.start && (
                  <Button
                    label={autosave ? "Replace and save" : "Replace"}
                    onPress={() => accept("Replace")}
                  />
                )}
                <Button
                  label={autosave ? "Insert and save" : "Insert"}
                  onPress={() => accept("Insert")}
                />
              </Row>
              <Row>
                <Button quiet label="Regenerate" onPress={generate} />
                <Button
                  quiet
                  label="Edit request"
                  onPress={() => {
                    show("");
                    warn("");
                  }}
                />
              </Row>
            </>
          ) : (
            <Button
              label="Send to Gemini"
              disabled={!input.trim() || input.length > maxInput}
              onPress={generate}
            />
          )}
        </>
      )}
    </FormGroup>
  );
}
export function WriteAccessSettings() {
  const [code, setCode] = useState("");
  const [configured, setConfigured] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    void readWriteAccess().then(
      (value) => {
        if (mounted.current) setConfigured(!!value);
      },
      () => {
        if (mounted.current) setStatus("Secure storage is unavailable.");
      },
    );
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") setCode("");
    });
    return () => {
      mounted.current = false;
      sub.remove();
    };
  }, []);
  async function update(clear = false) {
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      if (clear) await clearWriteAccess();
      else await saveWriteAccess(code.trim());
      if (mounted.current) {
        setConfigured(!clear);
        setCode("");
        setStatus(
          clear ? "Access code removed." : "Access code saved on this device.",
        );
      }
    } catch {
      if (mounted.current) setStatus("Could not update secure storage.");
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <>
      <Type kind="label">
        Private access · {configured ? "Code saved" : "Not configured"}
      </Type>
      <Field
        label="Private access code"
        value={code}
        onChangeText={setCode}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        maxLength={64}
        editable={!busy}
        placeholder="64-character access code"
      />
      <Type kind="small" tone="sub">
        Use the code you configured on the server, not your Gemini key. It stays
        in secure storage on this device and is not backed up.
      </Type>
      <Button
        quiet
        label="Save access code"
        disabled={busy || !validAccessCode(code.trim())}
        onPress={() => void update()}
      />
      {configured && (
        <Button
          quiet
          label="Remove access code"
          disabled={busy}
          onPress={() => void update(true)}
        />
      )}
      {!!status && <Type tone="sub">{status}</Type>}
    </>
  );
}
export function Correspondence({
  kind,
}: {
  kind: "Client message" | "Career introduction" | "Email";
}) {
  const prefs = useContext(WritingPreferences);
  const [text, set] = useState(""),
    [open, toggle] = useState(false);
  if (!prefs?.writeEnabled) return null;
  return (
    <>
      <Button
        quiet
        label={(open ? "Close " : "Draft ") + kind.toLowerCase()}
        onPress={() => toggle(!open)}
      />
      {open && (
        <>
          <WritingField
            label={kind}
            multiline
            writing={kind}
            value={text}
            onChangeText={set}
          />
          <Type kind="small" tone="sub">
            Select and copy to use this draft. It clears when you leave this
            page.
          </Type>
        </>
      )}
    </>
  );
}
