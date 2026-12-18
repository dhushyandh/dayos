import { saved } from "../../shared/feedback";
import { Label, Card, row } from "../../shared/Mobile";
import { type ReactNode } from "react";
import {
  useWindowDimensions,
  Alert,
  AppState,
  View,
  Pressable,
} from "react-native";
import { Actions, Balance, Tile, TabsRow } from "../Dashboard";
import { spendingSlices } from "../../core/dashboard";
import Svg, { Circle } from "react-native-svg";
import {
  Menu,
  Search,
  ChartNoAxesColumnIncreasing,
  ChevronDown,
  ChevronRight,
  Wallet,
  Utensils,
  Wifi,
  Laptop,
  ArrowRightLeft,
} from "lucide-react-native";
import {
  useStyle,
  Page,
  Button,
  Row,
  Type,
  Field,
  Choices,
  useColors,
} from "../../shared/ui";
import { clockText } from "../../core/appearance";
import { Plans, Trend, Upcoming, requestAlerts } from "./Plans";
import { plus } from "../../core/planning";
import {
  windows,
  saveWindow,
  rollover,
  thresholds,
  switchAlert,
  enabled,
} from "../../core/insights";
import { useState, useEffect } from "react";
import { useSession, useSheet, localDay } from "../../core/session";
import {
  archive,
  InputError,
  renameAccount,
  Category,
  categorySave,
  decimal,
  Filter,
  history,
  kinds,
  message,
  money,
  remove,
  report,
  saveBudget,
  shift,
  dateValid,
} from "../../core/ledger";
import { Pick, confirmDelete } from "./TransactionForm";

const sections = ["Overview", "Transactions", "Accounts", "Budgets"] as const;
const manage = ["Plans", "Categories", "Reports"] as const;
type Section = (typeof sections)[number] | (typeof manage)[number];
function useFinance() {
  const { c, p, wallets, refresh } = useSession(),
    sql = c.sql;
  function apply(fn: () => void) {
    try {
      fn();
      refresh();
    } catch (e) {
      Alert.alert("Finance", message(e));
    }
  }
  const categories = sql.getAllSync<Category>(
    "SELECT id,name FROM categories ORDER BY name",
  );
  return {
    sql,
    wallets,
    categories,
    apply,
    fmt: (n: bigint | number) => money(p.currency, n),
  };
}
function Line({ label, value }: { label: string; value: string }) {
  const color = useColors();
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        gap: 8,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderColor: color.line,
      }}
    >
      <Type tone="sub">{label}</Type>
      <Type kind="button">{value}</Type>
    </View>
  );
}
function Categories() {
  const { categories, apply, sql } = useFinance();
  const [name, setName] = useState(""),
    [id, select] = useState<string>();
  function clear() {
    select(undefined);
    setName("");
  }
  return (
    <>
      <Field
        label={id ? "Rename category" : "New category"}
        value={name}
        onChangeText={setName}
        maxLength={48}
        placeholder="Groceries"
      />
      <Button
        label={id ? "Save name" : "Create category"}
        onPress={() =>
          apply(() => {
            categorySave(sql, name, id);
            clear();
          })
        }
      />
      {id && <Button quiet label="Cancel" onPress={clear} />}
      {categories.map((cat) => (
        <View key={cat.id} style={{ gap: 8 }}>
          <Type kind="section">{cat.name}</Type>
          <Row>
            <Button
              quiet
              label="Rename"
              onPress={() => {
                select(cat.id);
                setName(cat.name);
              }}
            />
            <Button
              quiet
              destructive
              label="Delete"
              onPress={() =>
                confirmDelete("category", () =>
                  apply(() => {
                    remove(sql, "categories", cat.id);
                    clear();
                  }),
                )
              }
            />
          </Row>
        </View>
      ))}
    </>
  );
}
function Accounts({ open }: { open: (id: string) => void }) {
  const hidden = useStyle().balances === "Hidden";
  const [editing, edit] = useState(""),
    [name, setName] = useState("");
  const { sql, wallets, fmt, apply } = useFinance(),
    show = useSheet((s) => s.show);
  return (
    <>
      <Button label="Add account" onPress={() => show("Account")} />
      {wallets.map((w) => (
        <View key={w.id} style={{ gap: 8 }}>
          {editing === w.id ? (
            <>
              <Field
                label="Account name"
                value={name}
                maxLength={48}
                onChangeText={setName}
              />
              <Row>
                <Button
                  label="Save name"
                  onPress={() =>
                    apply(() => {
                      renameAccount(sql, w.id, name);
                      edit("");
                    })
                  }
                />
                <Button quiet label="Cancel" onPress={() => edit("")} />
              </Row>
            </>
          ) : (
            <Row>
              <View style={{ flex: 1 }}>
                <Type kind="section">{w.name}</Type>
              </View>
              <Pressable
                accessibilityRole="button"
                style={{ minHeight: 48, justifyContent: "center" }}
                onPress={() => {
                  edit(w.id);
                  setName(w.name);
                }}
              >
                <Type kind="small" tone="accent">
                  Rename
                </Type>
              </Pressable>
            </Row>
          )}
          <Type tone="sub" kind="small">
            {w.kind} · Opening {fmt(w.opening)}
            {w.archived ? " · Archived" : ""}
          </Type>
          <Type kind="title">{hidden ? "••••" : fmt(w.balance)}</Type>
          <Row>
            <Button quiet label="Account history" onPress={() => open(w.id)} />
            <Button
              quiet
              label={w.archived ? "Restore" : "Archive"}
              onPress={() => {
                const change = () =>
                  apply(() => archive(sql, w.id, !w.archived));
                if (w.archived) change();
                else
                  Alert.alert(
                    "Archive " + w.name + "?",
                    "This balance will leave your active total. History and monthly totals stay intact.",
                    [
                      { text: "Cancel", style: "cancel" },
                      { text: "Archive", onPress: change },
                    ],
                  );
              }}
            />
          </Row>
        </View>
      ))}
    </>
  );
}
function Budgets({ month }: { month: string }) {
  const { sql, categories, fmt, apply } = useFinance(),
    colors = useColors(),
    budgets = windows(sql, month, localDay(new Date()));
  const now = localDay(new Date()),
    initial = now.startsWith(month) ? now : month + "-01";
  const [period, choose] = useState("Monthly"),
    [start, from] = useState(initial),
    [end, to] = useState(plus(initial, 6));
  const weekly = period === "Weekly",
    monthly = period === "Monthly";
  const finish = weekly && dateValid(start) ? plus(start, 6) : end;

  const [category, set] = useState(""),
    [raw, amount] = useState("");
  const existing = budgets.find(
    (b) =>
      (b.category ?? "") === category &&
      (monthly ? !b.starts : b.starts === start && b.ends === finish),
  );
  return (
    <>
      <Type kind="section">Spending limits</Type>
      <Choices
        values={["Monthly", "Weekly", "Custom"]}
        value={period}
        set={(v) => {
          choose(v);
          amount("");
        }}
      />
      {!monthly && (
        <>
          <Field
            label="Start date (DD-MM-YYYY)"
            value={start}
            onChangeText={from}
          />
          {weekly ? (
            <Type tone="sub">Seven days through {finish}</Type>
          ) : (
            <Field
              label="End date (DD-MM-YYYY)"
              value={end}
              onChangeText={to}
            />
          )}
        </>
      )}
      <Pick
        label="Budget scope"
        list={categories}
        empty="Overall"
        value={category}
        set={(v) => {
          set(v);
          amount("");
        }}
      />
      <Field
        label={
          existing ? "New limit · currently " + fmt(existing.amount) : "Limit"
        }
        placeholder="0.00"
        keyboardType="decimal-pad"
        value={raw}
        onChangeText={amount}
      />
      <Button
        label={existing ? "Update budget" : "Set budget"}
        onPress={() =>
          apply(() => {
            if (monthly) saveBudget(sql, month, category, raw);
            else {
              if (start.slice(0, 7) > month || finish.slice(0, 7) < month)
                throw new InputError(
                  "Select a period that overlaps the displayed month.",
                );
              saveWindow(sql, start, finish, category, raw);
            }
            amount("");
          })
        }
      />
      {budgets.map((b) => (
        <View key={b.id} style={{ gap: 8 }}>
          <Type kind="section">{b.label ?? "Overall"}</Type>
          <Type kind="small" tone="sub">
            {b.from} – {b.to} · {b.daysLeft} days left
          </Type>
          <Type>
            {fmt(b.used)} of {fmt(b.amount)} · {String(b.percent)}%
          </Type>
          <View
            style={{ backgroundColor: colors.line, height: 8, borderRadius: 4 }}
          >
            <View
              style={{
                backgroundColor: colors.clay,
                width: `${b.width}%`,
                height: 8,
                borderRadius: 4,
              }}
            />
          </View>
          <Type tone={b.remaining < 0n ? "accent" : "sub"}>
            {b.remaining < 0n
              ? fmt(-b.remaining) + " over budget"
              : fmt(b.remaining) + " remaining"}
          </Type>
          <Type tone="sub" kind="small">
            Change from prior period · {fmt(b.change)}
          </Type>
          <Type kind="small">Notify me at</Type>
          <Row>
            {thresholds.map((t, i) => (
              <Button
                key={t}
                label={t + "%"}
                quiet={!enabled(b.alerts, i)}
                selected={enabled(b.alerts, i)}
                onPress={async () => {
                  if (enabled(b.alerts, i) || (await requestAlerts()))
                    apply(() => switchAlert(sql, b.id, i));
                }}
              />
            ))}
          </Row>
          {!b.starts && (
            <Button
              quiet
              label="Roll over to next month"
              onPress={() =>
                Alert.alert(
                  "Create next month’s budget?",
                  "The new limit includes this limit plus any unspent amount as of now.",
                  [
                    { text: "Cancel", style: "cancel" },
                    {
                      text: "Create",
                      onPress: () =>
                        apply(() => {
                          rollover(sql, b.id, month);
                          saved("Next month’s budget created");
                        }),
                    },
                  ],
                )
              }
            />
          )}
          <Row>
            <Button
              quiet
              label="Edit"
              onPress={() => {
                choose(b.starts ? "Custom" : "Monthly");
                from(b.from);
                to(b.to);
                set(b.category ?? "");
                amount(decimal(b.amount));
              }}
            />
            <Button
              quiet
              destructive
              label="Delete"
              onPress={() =>
                confirmDelete("budget", () =>
                  apply(() => {
                    remove(sql, "budgets", b.id);
                    amount("");
                  }),
                )
              }
            />
          </Row>
        </View>
      ))}
      <Type tone="sub" kind="small">
        Refunds reduce spending in the month they arrive. Transfers and balance
        corrections never use up a budget.
      </Type>
    </>
  );
}
function monthFilter(month: string, account = ""): Filter {
  const start = month + "-01",
    next = new Date(shift(month, 1) + "-01T00:00:00Z");
  next.setUTCDate(0);
  return {
    query: "",
    account,
    kind: "",
    category: "",
    from: start,
    to: next.toISOString().slice(0, 10),
  };
}
function History({
  month,
  account = "",
  compact = false,
}: {
  month: string;
  account?: string;
  compact?: boolean;
}) {
  const { sql, fmt, wallets, categories } = useFinance(),
    color = useColors(),
    show = useSheet((s) => s.show);
  const [f, set] = useState(() => monthFilter(month, account)),
    [filters, expand] = useState(false),
    [limit, more] = useState(compact ? 4 : 20);
  const style = useStyle();
  function change(v: Partial<Filter>) {
    set({ ...f, ...v });
    more(20);
  }
  const valid =
    (!f.from || dateValid(f.from)) &&
    (!f.to || dateValid(f.to)) &&
    (!f.from || !f.to || f.from <= f.to);
  const rows = valid ? history(sql, f, limit + 1) : [];
  return (
    <>
      {!compact && (
        <>
          <Field
            label="Search history"
            value={f.query}
            placeholder="Description, tags, method, account…"
            onChangeText={(query) => change({ query })}
          />
          <Button
            quiet
            label={
              filters ? "Hide filters" : "Filter by account, category or date"
            }
            onPress={() => expand(!filters)}
          />
          {filters && (
            <>
              <Pick
                label="Account"
                value={f.account}
                list={wallets}
                empty="Any"
                set={(account) => change({ account })}
              />
              <Pick
                label="Category"
                value={f.category}
                list={categories}
                empty="Any"
                set={(category) => change({ category })}
              />
              <Type kind="small">Type</Type>
              <Choices
                values={["All", ...kinds]}
                value={f.kind || "All"}
                set={(kind) => change({ kind: kind === "All" ? "" : kind })}
              />
              <Field
                label="From (DD-MM-YYYY)"
                value={f.from}
                onChangeText={(from) => change({ from })}
              />
              <Field
                label="To (DD-MM-YYYY)"
                value={f.to}
                onChangeText={(to) => change({ to })}
              />
              <Row>
                <Button
                  quiet
                  label="All dates"
                  onPress={() => change({ from: "", to: "" })}
                />
                <Button
                  quiet
                  label="Reset"
                  onPress={() => change(monthFilter(month))}
                />
              </Row>
            </>
          )}
          <Type kind="small" tone="sub">
            {[
              !f.from && !f.to
                ? "All dates"
                : (f.from || "Start") + " – " + (f.to || "Latest"),
              wallets.find((a) => a.id === f.account)?.name,
              categories.find((a) => a.id === f.category)?.name,
              f.kind,
            ]
              .filter(Boolean)
              .join(" ")}
          </Type>
        </>
      )}
      {!valid ? (
        <Type tone="accent">
          Enter a valid date range in DD-MM-YYYY format.
        </Type>
      ) : (
        !rows.length && (
          <Type tone="sub">
            {compact
              ? "No entries this month."
              : "No entries match these filters."}
          </Type>
        )
      )}
      {rows.slice(0, limit).map((r, i) => (
        <View key={r.id} style={{ gap: 8 }}>
          {rows[i - 1]?.day !== r.day && (
            <Type kind="label" tone="accent">
              {r.day}
            </Type>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={() => show(r.kind, r)}
            style={{
              gap: 5,
              paddingVertical: 12,
              minHeight: 48,
              borderBottomWidth: 1,
              borderColor: color.line,
            }}
          >
            <Row>
              <View style={{ flexGrow: 1, flexShrink: 1 }}>
                <Type kind="button">{r.description || r.label || r.kind}</Type>
              </View>
              <Type
                kind="button"
                tone={r.kind === "Expense" ? "accent" : "ink"}
              >
                {fmt(r.kind === "Expense" ? -r.amount : r.amount)}
              </Type>
            </Row>
            <Type kind="small" tone="sub">
              {clockText(r.time, style.clock)} · {r.kind} · {r.source}
              {r.target ? " → " + r.target : ""}
            </Type>
            <Type kind="small" tone="sub">
              {[r.label, r.method, r.tags].filter(Boolean).join(" · ")}
            </Type>
          </Pressable>
        </View>
      ))}
      {!compact && rows.length > limit && (
        <Button quiet label="Load more" onPress={() => more(limit + 20)} />
      )}
    </>
  );
}
function Overview({
  month,
  go,
  selectPeriod,
}: {
  month: string;
  go: (v: Section) => void;
  selectPeriod: ReactNode;
}) {
  const { sql, fmt, wallets } = useFinance(),
    show = useSheet((s) => s.show),
    c = useColors(),
    hidden = useStyle().balances === "Hidden";
  const [period, toggle] = useState(false),
    [width, setWidth] = useState(330),
    { fontScale } = useWindowDimensions();
  const summary = report(sql, month),
    { total, slices } = spendingSlices(summary.groups),
    items = history(sql, monthFilter(month), 3);
  const colors = ["#BF875B", "#939C6B", "#91B3C2", "#B297AC", "#F0C48F"];
  const today = localDay(new Date()),
    inline = width >= 300 * fontScale;
  const amount = (v: number | bigint) =>
    hidden ? "••••" : fmt(v).replace(/\.00$/, "");
  return (
    <>
      <Balance day={month + "-01"} finance accounts={() => go("Accounts")} />
      {wallets.some((a) => !a.archived) ? (
        <Actions finance />
      ) : (
        <Button label="Add account" onPress={() => show("Account")} />
      )}
      <Card>
        <View
          style={{ ...row, flexWrap: "wrap", justifyContent: "space-between" }}
        >
          <Label font="Serif" size={19}>
            Spending Overview
          </Label>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: period }}
            onPress={() => toggle(!period)}
            style={{ ...row, minHeight: 36, gap: 3 }}
          >
            <Label size={13} color={c.accent}>
              {today.startsWith(month)
                ? "This Month"
                : new Date(month + "-01T12:00:00").toLocaleDateString("en-IN", {
                    month: "short",
                    year: "numeric",
                  })}
            </Label>
            <ChevronDown size={16} color={c.accent} />
          </Pressable>
        </View>
        {period && selectPeriod}
        <View
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          style={{
            flexDirection: inline ? "row" : "column",
            gap: 15,
            alignItems: "center",
          }}
        >
          <View style={{ alignItems: "center", justifyContent: "center" }}>
            <Svg width={126} height={126} viewBox="0 0 120 120">
              <Circle
                cx={60}
                cy={60}
                r={51}
                fill="none"
                stroke={c.line}
                strokeWidth={15}
              />
              {slices.map((s, i) => (
                <Circle
                  key={i}
                  cx={60}
                  cy={60}
                  r={51}
                  fill="none"
                  stroke={colors[i]}
                  strokeWidth={15}
                  strokeDasharray={[s.length * 1.02 * Math.PI, 102 * Math.PI]}
                  transform={`rotate(${s.start * 3.6 - 90} 60 60)`}
                />
              ))}
            </Svg>
            <View
              style={{ position: "absolute", width: 83, alignItems: "center" }}
            >
              <Label lines={1} font="Serif" size={20}>
                {amount(total)}
              </Label>
              <Label color={c.sub}>Expenses</Label>
            </View>
          </View>
          <View
            style={inline ? { flex: 1, gap: 7 } : { width: "100%", gap: 7 }}
          >
            {!slices.length && (
              <Label color={c.sub} size={14}>
                No spending this month.
              </Label>
            )}
            {slices.map((s, i) => (
              <View key={i} style={{ ...row, gap: 6 }}>
                <View
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 5,
                    backgroundColor: colors[i],
                  }}
                />
                <Label size={13} style={{ flex: 1 }}>
                  {s.name}
                </Label>
                <Label size={13}>{s.percent}%</Label>
              </View>
            ))}
          </View>
        </View>
        {summary.spent !== total && (
          <Label color={c.sub}>
            Net expenses include refunds. The chart shows categories with
            positive spending.
          </Label>
        )}
      </Card>
      <Card>
        <Pressable
          accessibilityRole="button"
          onPress={() => go("Transactions")}
          style={{ ...row, flexWrap: "wrap", minHeight: 36 }}
        >
          <Label style={{ flexGrow: 1 }} font="Serif" size={19}>
            Recent Transactions
          </Label>
          <Label size={13} color={c.accent}>
            View All
          </Label>
          <ChevronRight size={16} color={c.accent} />
        </Pressable>
        {!items.length && (
          <Label size={14} color={c.sub}>
            No entries this month.
          </Label>
        )}
        {items.map((item, i) => {
          const debit = item.kind === "Expense",
            Icon =
              item.kind === "Income"
                ? Laptop
                : item.kind === "Transfer"
                  ? ArrowRightLeft
                  : /food|dinner/i.test(item.label ?? item.description)
                    ? Utensils
                    : /internet/i.test(item.description)
                      ? Wifi
                      : Wallet;
          return (
            <Pressable
              accessibilityRole="button"
              onPress={() => show(item.kind, item)}
              key={item.id}
              style={{
                ...row,
                gap: 9,
                minHeight: 52,
                paddingTop: 5,
                borderTopWidth: i ? 1 : 0,
                borderColor: c.line,
              }}
            >
              <View
                style={{
                  width: 37,
                  height: 37,
                  borderRadius: 12,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: (debit ? c.clay : c.sage) + "18",
                }}
              >
                <Icon size={20} color={debit ? c.accent : c.sage} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Label lines={2} font="Bold" size={14}>
                  {item.description || item.label || item.kind}
                </Label>
                <Label color={c.sub}>
                  {item.kind} · {item.label ?? item.source}
                </Label>
              </View>
              <View style={{ maxWidth: "41%", alignItems: "flex-end", gap: 3 }}>
                <Label
                  font="Bold"
                  size={15}
                  lines={1}
                  color={debit || item.amount < 0 ? c.accent : c.sage}
                >
                  {hidden || item.kind === "Transfer" || item.amount < 0
                    ? ""
                    : debit
                      ? "−"
                      : "+"}
                  {amount(item.amount)}
                </Label>
                <Label color={c.sub}>
                  {item.day === today
                    ? "Today"
                    : new Date(item.day + "T12:00:00").toLocaleDateString(
                        "en-IN",
                        { day: "numeric", month: "short" },
                      )}
                </Label>
              </View>
            </Pressable>
          );
        })}
      </Card>
      <Card>
        <Tile name="Savings" day={today} viewAll={() => go("Plans")} />
      </Card>
      <Upcoming />
      <Row>
        {(["Refund", "Adjustment"] as const).map((k) => (
          <Button key={k} quiet label={k} onPress={() => show(k)} />
        ))}
        <Button quiet label="Categories" onPress={() => go("Categories")} />
      </Row>
      <Card>
        <Label font="Serif" size={19}>
          Monthly cash flow
        </Label>
        <Line label="Income" value={amount(summary.income)} />
        <Line label="Expenses after refunds" value={amount(summary.spent)} />
        <Line label="Net" value={amount(summary.net)} />
        {summary.groups
          .filter((g) => BigInt(g.spent) !== 0n)
          .map((g) => (
            <Line
              key={g.category ?? "none"}
              label={g.label ?? "Uncategorized"}
              value={amount(BigInt(g.spent))}
            />
          ))}
      </Card>
      {!hidden && <Trend month={month} />}
    </>
  );
}
export function Finance() {
  const [section, select] = useState<(typeof sections)[number]>("Overview"),
    [offset, move] = useState(0),
    [base, reset] = useState(() => localDay(new Date()).slice(0, 7)),
    [account, focus] = useState("");
  useEffect(() => {
    const tick = () => reset(localDay(new Date()).slice(0, 7)),
      timer = setInterval(tick, 30000),
      sub = AppState.addEventListener("change", tick);
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  const month = shift(base, offset),
    color = useColors(),
    editor = useSheet((s) => s.editor);
  function go(v: Section) {
    if (v === "Plans" || v === "Categories" || v === "Reports")
      return editor(v, undefined, undefined, month + "-01");
    if (v === section) return;
    focus("");
    select(v);
  }
  const selectPeriod = <Month month={month} offset={offset} move={move} />;
  return (
    <Page tabs mobile key={section}>
      <View style={{ ...row, gap: 4 }}>
        <Pressable
          accessibilityLabel="Finance menu"
          accessibilityRole="button"
          style={{ width: 38, minHeight: 48, justifyContent: "center" }}
          onPress={() =>
            editor("Finance menu", undefined, undefined, month + "-01")
          }
        >
          <Menu size={22} color={color.ink} />
        </Pressable>
        <View style={{ flex: 1, gap: 2 }}>
          <Label font="Serif" size={29}>
            Finance
          </Label>
          <Label color={color.sub} size={13}>
            Track money, budgets and goals.
          </Label>
        </View>
        <Pressable
          accessibilityLabel="Search transactions"
          accessibilityRole="button"
          style={{ padding: 9 }}
          onPress={() => go("Transactions")}
        >
          <Search size={22} color={color.ink} />
        </Pressable>
        <Pressable
          accessibilityLabel="Financial reports"
          accessibilityRole="button"
          style={{ padding: 9 }}
          onPress={() => go("Reports")}
        >
          <ChartNoAxesColumnIncreasing size={24} color={color.ink} />
        </Pressable>
      </View>
      <TabsRow
        choices={sections}
        current={section}
        choose={(v) => go(v as Section)}
      />
      {(section === "Transactions" || section === "Budgets") && selectPeriod}
      {section === "Overview" ? (
        <Overview selectPeriod={selectPeriod} month={month} go={go} />
      ) : section === "Transactions" ? (
        <History key={month + account} month={month} account={account} />
      ) : section === "Budgets" ? (
        <Budgets key={month} month={month} />
      ) : (
        <Accounts
          open={(id) => {
            focus(id);
            select("Transactions");
          }}
        />
      )}
    </Page>
  );
}
function Month({
  month,
  offset,
  move,
}: {
  month: string;
  offset: number;
  move: (n: number) => void;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <Pressable
        accessibilityLabel="Previous month"
        accessibilityRole="button"
        style={{
          width: 48,
          minHeight: 48,
          justifyContent: "center",
          alignItems: "center",
        }}
        onPress={() => move(offset - 1)}
      >
        <Type kind="section" tone="accent">
          ‹
        </Type>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Return to current month"
        style={{ minHeight: 48, justifyContent: "center", flexShrink: 1 }}
        onPress={() => move(0)}
      >
        <Type kind="section">
          {new Date(month + "-01T12:00:00").toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric",
          })}
        </Type>
      </Pressable>
      <Pressable
        accessibilityLabel="Next month"
        accessibilityRole="button"
        style={{
          width: 48,
          minHeight: 48,
          justifyContent: "center",
          alignItems: "center",
        }}
        onPress={() => move(offset + 1)}
      >
        <Type kind="section" tone="accent">
          ›
        </Type>
      </Pressable>
    </View>
  );
}
export function FinanceTool() {
  const { mode, initialDay, editor, show } = useSheet(),
    base = localDay(new Date()).slice(0, 7),
    initial = initialDay?.slice(0, 7) ?? base;
  const [offset, move] = useState(
    () =>
      (Number(initial.slice(0, 4)) - Number(base.slice(0, 4))) * 12 +
      Number(initial.slice(5)) -
      Number(base.slice(5)),
  );
  const month = shift(base, offset);
  if (mode === "Categories") return <Categories />;
  if (mode === "Plans") return <Plans />;
  if (mode === "Reports")
    return (
      <>
        <Month month={month} offset={offset} move={move} />
        <Trend month={month} />
      </>
    );
  return (
    <>
      {manage.map((m) => (
        <Button
          key={m}
          quiet
          label={m}
          onPress={() => editor(m, undefined, undefined, initialDay)}
        />
      ))}
      <Button label="Explore DayOS" onPress={() => show("Explore")} />
    </>
  );
}
