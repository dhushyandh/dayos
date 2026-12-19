import { RecordRow, SmallAction } from "../../shared/Records";
import {
  Clock3,
  CalendarDays,
  Wallet,
  Users,
  BriefcaseBusiness,
  Folder,
  Timer,
  Leaf,
  Bell,
  SquareCheck,
  GraduationCap,
  ArrowUpRight,
  Notebook,
  BookOpen,
  Archive,
  Plus,
  Search as SearchIcon,
  SlidersHorizontal,
  X,
  ChevronDown,
  Pin,
  Tags,
  Check,
} from "lucide-react-native";
import { MobileHeader, Card, Label, center, row } from "../../shared/Mobile";
import { lines, spans } from "../../core/markdown";
import {
  useStyle,
  Button,
  Type,
  Field,
  Page,
  Picture,
  Choices,
  Row,
  useColors,
} from "../../shared/ui";
import { useCallback, useDeferredValue, useState } from "react";
import {
  Alert,
  AppState,
  Pressable,
  View,
  Text,
  TextInput,
  useWindowDimensions,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { useSession, useSheet, localDay } from "../../core/session";
import { verify } from "../../core/device";
import {
  shelves,
  changePreview,
  notebook,
  organise,
  moveNote,
  Shelf,
  protectedJournal,
  journalLock,
  moods,
  review,
} from "../../core/notes";
import {
  search,
  categories,
  Group,
  Hit,
  transaction,
  recent,
  remember,
  clearRecent,
  suggestions,
} from "../../core/search";
import { dateValid, message, money, shift, history } from "../../core/ledger";
import { plus, days } from "../../core/planning";

export function Notes({ onMenu }: { onMenu?: () => void } = {}) {
  const [tab, select] = useState("Notes"),
    c = useColors();
  return (
    <Page tabs mobile key={tab}>
      <MobileHeader onMenu={onMenu} />
      <View
        style={{
          flexDirection: "row",
          backgroundColor: c.muted,
          padding: 4,
          borderRadius: 20,
          gap: 3,
        }}
      >
        {(
          [
            ["Notes", Notebook],
            ["Journal", BookOpen],
            ["Archive", Archive],
          ] as const
        ).map(([name, Icon]) => {
          const active = tab === name,
            ink = active ? (c.night ? c.bg : "#fff8ef") : c.ink;
          return (
            <Pressable
              key={name}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => select(name)}
              style={{
                ...row,

                justifyContent: "center",
                flex: 1,
                flexWrap: "wrap",
                gap: 5,
                borderRadius: 24,
                minHeight: 44,
                paddingVertical: 6,
                backgroundColor: active ? c.accent : "transparent",
              }}
            >
              <Icon size={18} color={ink} strokeWidth={1.7} />
              <Label
                size={14}
                font="Bold"
                color={ink}
                style={{ flexShrink: 1, textAlign: "center" }}
              >
                {name}
              </Label>
            </Pressable>
          );
        })}
      </View>
      {tab === "Journal" ? <Diary /> : <Library archive={tab === "Archive"} />}
    </Page>
  );
}
function Library({ archive }: { archive: boolean }) {
  const {
      c: { sql },
      refresh,
      p,
    } = useSession(),
    editor = useSheet((s) => s.editor),
    c = useColors();
  const [query, find] = useState(""),
    [searchFocused, focusSearch] = useState(false),
    [shelf, pick] = useState<Shelf>(archive ? "Archive" : "All"),
    [folder, file] = useState(""),
    [tag, setTag] = useState(""),
    [created, sort] = useState(false),
    [limit, more] = useState(30),
    [panel, open] = useState(""),
    [width, setWidth] = useState(350),
    { fontScale } = useWindowDimensions();
  const rows = notebook(
      sql,
      shelf,
      useDeferredValue(query),
      folder,
      tag,
      created,
      limit + 1,
    ),
    options = organise(sql),
    trash = shelf === "Trash";
  function reset(next: Shelf) {
    pick(next);
    file("");
    setTag("");
    more(30);
    open("");
  }
  function toggle(name: string) {
    open(panel === name ? "" : name);
  }
  function update(action: () => void) {
    try {
      action();
      refresh();
    } catch (e) {
      Alert.alert(message(e));
    }
  }
  const compact = width < 324 * fontScale;
  const chips = [
    {
      title: folder || (shelf === "Favourites" || trash ? shelf : "All"),
      icon: ChevronDown,
      active: shelf !== "Pinned" && !tag,
      press: () => toggle("filters"),
    },
    {
      title: "Pinned",
      icon: Pin,
      active: shelf === "Pinned",
      press: () => reset(shelf === "Pinned" ? "All" : "Pinned"),
    },
    {
      title: tag ? "#" + tag : "Tags",
      icon: Tags,
      active: !!tag || panel === "tags",
      press: () => toggle("tags"),
    },
    {
      title: created ? "Created" : "Updated",
      icon: ChevronDown,
      active: panel === "sort",
      press: () => toggle("sort"),
    },
  ];
  return (
    <>
      <View style={{ ...row, gap: 12, flexWrap: "wrap" }}>
        <View style={{ flexGrow: 1, flexBasis: 130, gap: 5 }}>
          <Label size={compact ? 26 : 31} font="Serif">
            {archive ? "Archive" : "Your Notebook"}
          </Label>
          <Label size={14} color={c.sub}>
            {archive
              ? "Archived notes and trash"
              : rows.length > limit
                ? limit + "+ notes"
                : rows.length + (rows.length === 1 ? " note" : " notes")}
            {!archive && (query || tag || folder || shelf !== "All")
              ? " found"
              : ""}
          </Label>
        </View>
        {!archive && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="New note"
            onPress={() => editor("Note")}
            style={({ pressed }) => ({
              ...row,
              gap: 5,
              backgroundColor: c.accent,
              borderRadius: 23,
              paddingHorizontal: 15,
              minHeight: 46,
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <Plus color={c.night ? c.bg : c.paper} size={18} />
            <Label size={15} color={c.night ? c.bg : c.paper} font="Bold">
              Note
            </Label>
          </Pressable>
        )}
      </View>
      {!archive &&
        !query &&
        !searchFocused &&
        shelf === "All" &&
        !tag &&
        !folder && <Picture id="books" ratio={3.7} />}
      <View
        style={{
          ...row,
          gap: 8,
          paddingLeft: 13,
          borderColor: searchFocused ? c.accent : c.line,
          borderRadius: 16,
          borderWidth: 1,
          backgroundColor: c.paper,
        }}
      >
        <SearchIcon size={20} color={c.sub} />
        <TextInput
          accessibilityLabel="Find a note"
          onFocus={() => focusSearch(true)}
          onBlur={() => focusSearch(false)}
          placeholder="Find a note…"
          placeholderTextColor={c.sub}
          value={query}
          onChangeText={(v) => {
            find(v);
            more(30);
          }}
          style={{
            flex: 1,
            minWidth: 0,
            fontFamily: "Sans",
            color: c.ink,
            fontSize: 15,
            paddingVertical: 12,
          }}
        />
        {!!query && (
          <Pressable
            accessibilityLabel="Clear search"
            accessibilityRole="button"
            onPress={() => find("")}
            style={{ ...center, minWidth: 34, minHeight: 44 }}
          >
            <X size={17} color={c.sub} />
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Filter & sort"
          accessibilityState={{ expanded: panel === "filters" }}
          onPress={() => toggle("filters")}
          style={{ ...center, width: 44, minHeight: 44 }}
        >
          <SlidersHorizontal size={20} color={c.ink} />
        </Pressable>
      </View>
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{ ...row, flexWrap: "wrap", gap: 6 }}
      >
        {chips.map(({ title, icon: Icon, active, press }, i) =>
          archive && i !== 3 ? null : (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={press}
              style={{
                ...row,
                flexGrow: 1,
                flexBasis: compact ? "45%" : "auto",
                maxWidth: "100%",
                borderWidth: 1,
                borderColor: active ? c.clay + "33" : c.line,
                backgroundColor: active ? c.clay + "22" : c.paper,
                minHeight: 44,
                borderRadius: 22,
                justifyContent: "center",
                paddingHorizontal: 7,
                gap: 4,
              }}
            >
              <Icon size={14} color={c.ink} />
              <Label size={13} style={{ flexShrink: 1 }} lines={2}>
                {title}
              </Label>
            </Pressable>
          ),
        )}
      </View>
      {!!panel && (
        <Card>
          {panel === "filters" && !archive && (
            <>
              <Choices
                values={shelves.filter((v) => v !== "Archive")}
                value={shelf}
                set={reset}
              />
              {!trash && !!options.folders.length && (
                <>
                  <Label font="Bold" size={14}>
                    Folders
                  </Label>
                  <Choices
                    values={options.folders}
                    value={folder}
                    set={(v) => {
                      file(folder === v ? "" : v);
                      more(30);
                      open("");
                    }}
                  />
                </>
              )}
            </>
          )}
          {panel === "tags" && (
            <>
              <Label font="Bold" size={14}>
                Tags
              </Label>
              {options.tags.length ? (
                <Choices
                  values={options.tags}
                  value={tag}
                  set={(v) => {
                    if (trash) pick("All");
                    setTag(tag === v ? "" : v);
                    more(30);
                    open("");
                  }}
                />
              ) : (
                <Label size={14} color={c.sub}>
                  Add a tag in a note to filter by it here.
                </Label>
              )}
            </>
          )}
          {panel !== "tags" && (
            <Choices
              values={["Updated", "Created"]}
              value={created ? "Created" : "Updated"}
              set={(v) => {
                sort(v === "Created");
                open("");
              }}
            />
          )}
          <Button
            quiet
            label="Clear filters"
            onPress={() => {
              reset(archive ? "Archive" : "All");
              find("");
              sort(false);
            }}
          />
        </Card>
      )}
      {!rows.length && (
        <Card>
          <Label size={15} color={c.sub}>
            {query || folder || tag
              ? "No matching notes."
              : archive
                ? "Archived notes will appear here."
                : trash
                  ? "Trash is empty."
                  : shelf === "All"
                    ? "Capture an idea with + Note."
                    : "No notes here yet."}
          </Label>
        </Card>
      )}
      {rows.slice(0, limit).map((r) => {
        const title =
          r.title.trim() ||
          r.body.trim().split("\n")[0]?.slice(0, 75) ||
          "Untitled note";
        const body = lines(r.body).filter(
          (l) => l.value.trim() && l.type !== "fence",
        );
        const preview = body.slice(r.title.trim() ? 0 : 1).slice(0, 3);
        const date = new Date(
          created ? r.created : r.updated,
        ).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        });
        const tint = r.pinned
          ? c.accent
          : r.favourite
            ? c.lavender
            : preview.some((l) => l.type === "check")
              ? c.sage
              : c.sky;
        const edit = () => editor("Note", r.id);
        return (
          <Card key={r.id}>
            <View style={{ ...row, gap: 5 }}>
              <Pressable
                accessibilityRole="button"
                disabled={trash}
                onPress={edit}
                style={{ flex: 1, gap: 5, minHeight: 44 }}
              >
                <Label
                  size={11}
                  font="Bold"
                  color={tint}
                  style={{ letterSpacing: 0.8 }}
                >
                  {[
                    r.pinned ? "Pinned" : "",
                    r.folder,
                    r.favourite ? "Favourite" : "",
                    date,
                  ]
                    .filter(Boolean)
                    .join("  ·  ")
                    .toUpperCase()}
                </Label>
                <Label size={20} lines={2} font="Serif">
                  {title}
                </Label>
              </Pressable>
              {!trash && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={(r.pinned ? "Unpin " : "Pin ") + title}
                  onPress={() =>
                    update(() => changePreview(sql, p.id, r, "pin"))
                  }
                  style={{
                    ...center,
                    width: 44,
                    height: 44,
                    borderRadius: 16,
                    backgroundColor: tint + "14",
                  }}
                >
                  <Pin
                    size={19}
                    color={r.pinned ? c.accent : c.sub}
                    fill={r.pinned ? c.accent : "none"}
                  />
                </Pressable>
              )}
            </View>
            {!!preview.length && (
              <View style={{ gap: 4 }}>
                {preview.map((l) => {
                  const check = l.type === "check";
                  return (
                    <Pressable
                      key={l.index}
                      disabled={trash}
                      accessibilityRole={check ? "checkbox" : "button"}
                      accessibilityState={
                        check ? { checked: !!l.checked } : undefined
                      }
                      onPress={
                        check
                          ? () =>
                              update(() => changePreview(sql, p.id, r, l.index))
                          : edit
                      }
                      style={{ ...row, gap: 9, minHeight: check ? 44 : 20 }}
                    >
                      {check && (
                        <View
                          style={{
                            ...center,
                            width: 17,
                            height: 17,
                            borderRadius: 4,
                            borderWidth: 1.2,
                            borderColor: l.checked ? c.sage : c.sub,
                            backgroundColor: l.checked ? c.sage : "transparent",
                          }}
                        >
                          {l.checked && (
                            <Check size={13} color={c.paper} strokeWidth={3} />
                          )}
                        </View>
                      )}
                      <Label
                        style={{
                          flex: 1,
                          lineHeight: 21,
                          textDecorationLine: l.checked
                            ? "line-through"
                            : "none",
                        }}
                        size={15}
                        lines={preview.length === 1 ? 3 : 2}
                        color={c.sub}
                      >
                        {spans(l.value)
                          .map((s) => s.value)
                          .join("")}
                      </Label>
                    </Pressable>
                  );
                })}
              </View>
            )}
            {!!r.tags && (
              <View style={{ ...row, flexWrap: "wrap", gap: 6 }}>
                {r.tags.split(", ").map((t) => (
                  <Label
                    key={t}
                    lines={2}
                    color={tint}
                    font="Bold"
                    style={{
                      backgroundColor: tint + "14",
                      borderRadius: 9,
                      paddingHorizontal: 9,
                      paddingVertical: 5,
                      maxWidth: "100%",
                    }}
                  >
                    #{t}
                  </Label>
                ))}
              </View>
            )}
            {(trash || archive) && (
              <Button
                quiet
                label={
                  trash
                    ? r.archived
                      ? "Restore to archive"
                      : "Restore"
                    : "Unarchive"
                }
                onPress={() =>
                  update(() =>
                    moveNote(sql, r, trash ? "Restore" : "Unarchive"),
                  )
                }
              />
            )}
          </Card>
        );
      })}
      {rows.length > limit && (
        <Button quiet label="Show more" onPress={() => more(limit + 30)} />
      )}
    </>
  );
}
function Diary() {
  const {
      c: { sql },
    } = useSession(),
    [locked, set] = useState(() => protectedJournal(sql)),
    [open, unlock] = useState(!locked);
  useFocusEffect(
    useCallback(() => {
      const hide = () => {
        if (protectedJournal(sql)) unlock(false);
      };
      const sub = AppState.addEventListener("change", (s) => {
        if (s === "background") hide();
      });
      return () => {
        sub.remove();
        hide();
      };
    }, [sql]),
  );
  async function authenticate(toggle: boolean) {
    try {
      if (!(await verify()))
        return Alert.alert("Biometric authentication required.");
      if (toggle) {
        journalLock(sql, !locked);
        set(!locked);
        unlock(locked);
      } else unlock(true);
    } catch {
      Alert.alert("Could not confirm biometrics.");
    }
  }
  return (
    <>
      <Type kind="title">Personal journal</Type>
      <Picture id="rest" ratio={4} />
      {open ? (
        <>
          <Review />
          <Button
            quiet
            label={locked ? "Disable journal lock" : "Enable journal lock"}
            onPress={() => authenticate(true)}
          />
          {locked && <Button label="Lock now" onPress={() => unlock(false)} />}
        </>
      ) : (
        <Button label="Unlock journal" onPress={() => authenticate(false)} />
      )}
    </>
  );
}
function Review() {
  const {
      c: { sql },
    } = useSession(),
    editor = useSheet((s) => s.editor),
    color = useColors();
  const today = localDay(new Date()),
    [day, pick] = useState(today),
    [period, set] = useState("Month"),
    [q, find] = useState(""),
    [mood, choose] = useState(""),
    [jump, type] = useState("");
  const weekly = period === "Week",
    { rows, counts, from, to } = review(sql, day, weekly, q, mood);
  const offset = (new Date(from + "T12:00Z").getUTCDay() + 6) % 7;
  function move(n: number) {
    const next = weekly ? plus(day, n * 7) : shift(day.slice(0, 7), n) + "-01";
    if (next >= "1900-01-01" && next <= "2199-12-31") pick(next);
  }
  const open = (d: string) => editor("Journal", undefined, undefined, d);
  return (
    <>
      <Button label="Write today" onPress={() => open(today)} />
      <Choices values={["Week", "Month"]} value={period} set={set} />
      <Row>
        <Button label="Previous" quiet onPress={() => move(-1)} />
        <Button label="Today" quiet onPress={() => pick(today)} />
        <Button label="Next" quiet onPress={() => move(1)} />
      </Row>
      <Type kind="section">
        {from} – {to}
      </Type>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {["M", "T", "W", "T", "F", "S", "S"].map((v, i) => (
          <View key={i} style={{ width: "14.28%", alignItems: "center" }}>
            <Type kind="label" tone="sub">
              {v}
            </Type>
          </View>
        ))}
        {Array.from({ length: days(from, to) + 1 + offset }, (_, i) => {
          if (i < offset) return <View key={i} style={{ width: "14.28%" }} />;
          const d = plus(from, i - offset),
            has = rows.some((x) => x.day === d);
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={d + (has ? ", entry" : "")}
              key={d}
              onPress={() => open(d)}
              style={{
                width: "14.28%",
                minHeight: 48,
                borderRadius: 16,
                backgroundColor: has ? color.ink : color.bg,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Type tone={has ? "bg" : today === d ? "accent" : "ink"}>
                {Number(d.slice(-2))}
              </Type>
            </Pressable>
          );
        })}
      </View>
      <Field
        label="Jump to date · DD-MM-YYYY"
        value={jump}
        onChangeText={type}
      />
      {!!jump && (
        <Button
          quiet
          disabled={
            !dateValid(jump) || jump < "1900-01-01" || jump > "2199-12-31"
          }
          label="View period"
          onPress={() => {
            pick(jump);
            type("");
          }}
        />
      )}
      <Field label="Search this period" value={q} onChangeText={find} />
      <Choices
        values={moods}
        value={mood}
        set={(v) => choose(v === mood ? "" : v)}
      />
      <Type kind="section">{weekly ? "Weekly" : "Monthly"} review</Type>
      <Type tone="sub">
        {rows.length} entries ·{" "}
        {rows.filter((r) => r.achievements.trim()).length} days with
        achievements
      </Type>
      {!!counts.length && (
        <Type tone="accent">
          {counts.map((x) => x.m + " " + x.count).join(" · ")}
        </Type>
      )}
      {rows.map((r) => (
        <Pressable
          accessibilityRole="button"
          key={r.id}
          onPress={() => open(r.day)}
          style={{
            minHeight: 48,
            borderTopWidth: 1,
            borderColor: color.line,
            paddingTop: 10,
            gap: 6,
          }}
        >
          <Type kind="button">
            {r.day} · {r.mood || "Journal"}
          </Type>
          {[r.highlights, r.gratitude, r.achievements, r.reflection]
            .filter(Boolean)
            .map((v, i) => (
              <Type key={i} kind="small" tone="sub">
                {v.slice(0, 100)}
              </Type>
            ))}
        </Pressable>
      ))}
    </>
  );
}
function Match({
  text,
  q,
  secondary = false,
}: {
  text: string;
  q: string;
  secondary?: boolean;
}) {
  const c = useColors(),
    i = text.toLowerCase().indexOf(q.toLowerCase());
  const style = {
    fontSize: secondary ? 14 : 16,
    fontFamily: secondary ? "Sans" : "Bold",
    color: secondary ? c.sub : c.ink,
    lineHeight: 21,
  };
  if (i < 0)
    return (
      <Text numberOfLines={2} style={style}>
        {text.slice(0, 80)}
      </Text>
    );
  return (
    <Text numberOfLines={3} style={style}>
      {i > 30 ? "…" : ""}
      {text.slice(Math.max(0, i - 30), i)}
      <Text
        style={{
          color: c.accent,
          fontFamily: "Bold",
          backgroundColor: c.accent + "18",
        }}
      >
        {text.slice(i, i + q.length)}
      </Text>
      {text.slice(i + q.length, i + q.length + 55)}
    </Text>
  );
}
const groupIcons = {
  Client: Users,
  Freelance: BriefcaseBusiness,
  Application: GraduationCap,
  Learning: BookOpen,
  Habits: Leaf,
  Focus: Timer,
  Note: Notebook,
  Task: SquareCheck,
  Project: Folder,
  Event: CalendarDays,
  Account: Wallet,
  Transaction: Wallet,
  Reminder: Bell,
  Journal: BookOpen,
};
export function Search({ sheet = false }: { sheet?: boolean } = {}) {
  const hidden = useStyle().balances === "Hidden";
  const {
      c: { sql },
      wallets,
      p,
    } = useSession(),
    { editor, show } = useSheet(),
    color = useColors();
  const [term, find] = useState(""),
    q = useDeferredValue(term.trim()),
    [group, filter] = useState<Group>(),
    [account, view] = useState(""),
    [limit, more] = useState(12),
    [options, toggle] = useState(false),
    [, update] = useState(0);
  const examples = q ? [] : suggestions(sql);
  const groups = categories(sql),
    hits = search(sql, q, group, limit + 1),
    prior = recent(sql),
    wallet = wallets.find((w) => w.id === account);
  function open(r: Hit) {
    if (r.kind !== "Journal") remember(sql, q);
    switch (r.kind) {
      case "Account":
        view(r.id);
        break;
      case "Transaction": {
        const t = transaction(sql, r.id);
        if (t) show(t.kind, t);
        break;
      }
      case "Reminder":
        editor("Notice", r.id);
        break;
      case "Journal":
        editor("Journal", undefined, undefined, r.title);
        break;
      default:
        editor(r.kind, r.id);
    }
  }
  return (
    <>
      {!sheet && <Type kind="title">Search DayOS</Type>}
      <Field
        label="Search all records"
        placeholder="Notes, tasks, payments…"
        icon={SearchIcon}
        returnKeyType="search"
        autoCapitalize="none"
        value={term}
        maxLength={100}
        onChangeText={(s) => {
          find(s);
          view("");
          more(12);
        }}
        onSubmitEditing={() => {
          if (group !== "Journal") remember(sql, term);
          update((n) => n + 1);
        }}
      />
      <Row>
        <SmallAction
          icon={SlidersHorizontal}
          label={group || "All categories"}
          onPress={() => toggle(!options)}
        />
        {!!term && (
          <SmallAction
            icon={X}
            label="Clear"
            onPress={() => {
              find("");
              view("");
            }}
          />
        )}
      </Row>
      {options && (
        <Choices
          values={["All", ...groups] as const}
          value={group || "All"}
          set={(v) => {
            filter(v === "All" ? undefined : v);
            view("");
            toggle(false);
          }}
        />
      )}
      {wallet && (
        <View
          style={{
            gap: 8,
            padding: 16,
            backgroundColor: color.paper,
            borderRadius: 16,
          }}
        >
          <Type kind="section">
            {wallet.name} · {wallet.kind}
          </Type>
          <Type>
            {hidden ? "••••" : money(p.currency, wallet.balance)}
            {wallet.archived ? " · Archived" : ""}
          </Type>
          {history(
            sql,
            { account, kind: "", category: "", query: "", from: "", to: "" },
            10,
          ).map((t) => (
            <Button
              key={t.id}
              label={t.day + " · " + (t.description || t.kind)}
              quiet
              onPress={() => show(t.kind, t)}
            />
          ))}
          <Button quiet label="Close account" onPress={() => view("")} />
        </View>
      )}
      {!q && (
        <>
          {!!prior.length && (
            <>
              <View
                style={{
                  ...row,
                  justifyContent: "space-between",
                  gap: 6,
                  flexWrap: "wrap",
                }}
              >
                <Type kind="section">Recent searches</Type>
                <SmallAction
                  label="Clear history"
                  onPress={() => {
                    clearRecent(sql);
                    update((n) => n + 1);
                  }}
                />
              </View>
              <Row>
                {prior.map((x) => (
                  <SmallAction
                    icon={Clock3}
                    key={x}
                    label={x}
                    onPress={() => find(x)}
                  />
                ))}
              </Row>
            </>
          )}
          {!!examples.length && (
            <>
              <Type kind="section">Try searching for</Type>
              <Row>
                {examples.map((x) => (
                  <SmallAction
                    icon={ArrowUpRight}
                    key={x}
                    label={x}
                    onPress={() => {
                      filter(undefined);
                      find(x);
                    }}
                  />
                ))}
              </Row>
            </>
          )}
          {protectedJournal(sql) && (
            <Type tone="sub">
              Protected entries are searchable only inside Journal. Recent
              searches are off.
            </Type>
          )}
        </>
      )}
      {!!q && !hits.length && (
        <Card>
          <Type kind="section">No matches</Type>
          <Type tone="sub">
            Try a shorter phrase or choose another category.
          </Type>
          {group && (
            <SmallAction
              label="Search all categories"
              onPress={() => filter(undefined)}
            />
          )}
        </Card>
      )}
      {groups.map((k) => {
        const list = hits.filter((h) => h.kind === k);
        return (
          !!list.length && (
            <View key={k} style={{ gap: 8 }}>
              <View style={{ ...row, gap: 8 }}>
                <Type kind="section">{k}</Type>
                <Label font="Bold" color={color.accent}>
                  {Math.min(list.length, limit)}
                  {list.length > limit ? "+" : ""}
                </Label>
              </View>
              {list.slice(0, limit).map((r) => (
                <RecordRow
                  key={r.id}
                  icon={groupIcons[k]}
                  tint={
                    k === "Note"
                      ? "lavender"
                      : k === "Task"
                        ? "sage"
                        : k === "Event"
                          ? "sky"
                          : "accent"
                  }
                  title={<Match text={r.title} q={q} />}
                  detail={
                    r.detail &&
                    r.detail !== r.title &&
                    !(hidden && r.kind === "Transaction") ? (
                      <Match text={r.detail} q={q} secondary />
                    ) : null
                  }
                  onPress={() => open(r)}
                />
              ))}
              {list.length > limit && (
                <Button
                  label="Show more"
                  quiet
                  onPress={() => more(limit + 12)}
                />
              )}
            </View>
          )
        );
      })}
    </>
  );
}
