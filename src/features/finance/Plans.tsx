import { saved } from "../../shared/feedback";
import {
  FormGroup,
  OptionRow,
  useStyle,
  Row,
  Type,
  Button,
  Choices,
  Field,
  Picture,
  useColors,
} from "../../shared/ui";
import { useRef, useState } from "react";
import { Alert, View, Pressable } from "react-native";
import {
  Plus,
  PiggyBank,
  BookOpen,
  Plane,
  House,
  Landmark,
} from "lucide-react-native";
import { useSession, localDay, useSheet } from "../../core/session";
import { reminders } from "../../core/device";
import { decimal, Category, message, money } from "../../core/ledger";
import {
  contribute,
  unallocated,
  goals,
  changeGoal,
  deleteGoal,
  Goal,
  createGoal,
  createPlan,
  plans,
  pay,
  payments,
  undo,
  state,
  cycles,
  costs,
  debt,
  Plan,
  PlanInput,
  GoalInput,
  Kind,
  plus,
} from "../../core/planning";
import { analytics } from "../../core/insights";
import { Pick } from "./TransactionForm";

const icons = {
  Travel: Plane,
  Home: House,
  Study: BookOpen,
  Reserve: Landmark,
};
const colours = {
  Clay: "clay",
  Sage: "sage",
  Sky: "sky",
  Lavender: "lavender",
} as const;
const today = () => localDay(new Date());
function usePlan() {
  const { c, p, refresh, wallets } = useSession(),
    sql = c.sql;
  function run(action: () => void) {
    try {
      action();
      refresh();
    } catch (e) {
      Alert.alert("Financial planning", message(e));
    }
  }
  return {
    wallets,
    sql,
    run,
    fmt: (value: bigint | number) => money(p.currency, value),
  };
}
function confirm(title: string, body: string, action: () => void) {
  Alert.alert(title, body, [
    { text: "Cancel", style: "cancel" },
    { text: "Confirm", onPress: action },
  ]);
}
export async function requestAlerts() {
  try {
    if (await reminders()) return true;
  } catch {}
  Alert.alert(
    "Notifications unavailable",
    "Allow notifications in Android settings to enable reminders.",
  );
  return false;
}
function Reminder({
  on,
  change,
}: {
  on: boolean;
  change: (v: boolean) => void;
}) {
  return (
    <Button
      quiet={!on}
      label={on ? "Reminder on · 9 am" : "Add 9 am reminder"}
      onPress={async () => {
        if (on || (await requestAlerts())) change(!on);
      }}
    />
  );
}
function Create({
  section,
  close,
  goal,
}: {
  goal?: Goal;
  section: string;
  close: () => void;
}) {
  const { sql, run, wallets } = usePlan(),
    active = wallets.filter((x) => !x.archived);
  const saving = section === "Savings",
    loan = section === "Debts";
  const [d, set] = useState<PlanInput & GoalInput>({
    kind: loan ? "Borrowed" : "Subscription",
    name: "",
    target: "",
    account: active[0]?.id ?? "",
    amount: "",
    due: plus(today(), saving ? 90 : 1),
    cycle: "Monthly",
    category: "",
    notes: "",
    priority: "Normal",
    icon: "Reserve",
    colour: "Clay",
    automatic: false,
    reminder: false,
    ...(goal
      ? {
          name: goal.name,
          account: goal.account,
          amount: decimal(goal.target),
          target: decimal(goal.target),
          due: goal.due,
          notes: goal.notes,
          colour: goal.colour,
          priority: goal.priority,
          icon: goal.icon,
          reminder: !!goal.reminder,
        }
      : {}),
  });
  function edit(changes: Partial<typeof d>) {
    set((old) => ({ ...old, ...changes }));
  }
  const submitted = useRef(false);
  function submit() {
    if (submitted.current) return;
    run(() => {
      if (goal) changeGoal(sql, goal, d);
      else if (saving) createGoal(sql, d, today());
      else createPlan(sql, d);
      submitted.current = true;
      saved(goal ? "Goal updated" : saving ? "Goal created" : "Plan saved");
      close();
    });
  }
  return (
    <>
      <Type kind="section">
        {saving
          ? goal
            ? "Edit savings goal"
            : "New savings goal"
          : loan
            ? "Record a debt"
            : "New payment plan"}
      </Type>
      {!saving && (
        <Choices
          values={
            loan
              ? (["Borrowed", "Lent"] as const)
              : (["Subscription", "Bill"] as const)
          }
          value={d.kind}
          set={(kind: Kind) => edit({ kind })}
        />
      )}
      {loan && (
        <Type tone="sub">
          Enter the remaining principal. Only repayments change the account
          balance. Interest is separate.
        </Type>
      )}
      <Field
        label={loan ? "Person or lender" : "Name"}
        maxLength={80}
        value={d.name}
        onChangeText={(name) => edit({ name })}
      />
      <Field
        label={
          saving
            ? "Target amount"
            : loan
              ? "Outstanding amount"
              : "Amount per payment"
        }
        keyboardType="decimal-pad"
        placeholder="0.00"
        value={d.amount}
        onChangeText={(amount) => edit({ amount, target: amount })}
      />
      <Pick
        label="Linked account"
        value={d.account}
        list={active}
        set={(account) => edit({ account })}
      />
      <Field
        label={(saving ? "Target date" : "Next due date") + " (DD-MM-YYYY)"}
        value={d.due}
        onChangeText={(due) => edit({ due })}
      />
      {saving ? (
        <>
          <Type kind="small">Priority</Type>
          <Choices
            values={["High", "Normal", "Low"]}
            value={d.priority}
            set={(priority) => edit({ priority })}
          />
          <Type kind="small">Illustration and colour</Type>
          <Choices
            values={Object.keys(icons)}
            value={d.icon}
            set={(icon) => edit({ icon })}
          />
          <Choices
            values={Object.keys(colours)}
            value={d.colour}
            set={(colour) => edit({ colour })}
          />
          <Field
            label="Notes"
            maxLength={320}
            value={d.notes}
            onChangeText={(notes) => edit({ notes })}
          />
        </>
      ) : (
        !loan && (
          <>
            <Pick
              label="Category"
              empty="Uncategorized"
              list={sql.getAllSync<Category>(
                "SELECT id,name FROM categories ORDER BY name",
              )}
              value={d.category}
              set={(category) => edit({ category })}
            />
            <Type kind="small">Billing cycle</Type>
            <Choices
              values={cycles}
              value={d.cycle}
              set={(cycle) => edit({ cycle })}
            />
            <Choices
              values={["Manual", "Auto-record"]}
              value={d.automatic ? "Auto-record" : "Manual"}
              set={(v) => edit({ automatic: v === "Auto-record" })}
            />
            <Type kind="small" tone="sub">
              {d.automatic
                ? "DayOS records every due expense, including missed dates, when opened. No money is sent."
                : "Mark each payment after paying it yourself."}
            </Type>
          </>
        )
      )}
      <Reminder on={d.reminder} change={(reminder) => edit({ reminder })} />
      <Button
        label={saving ? "Save goal" : loan ? "Save debt" : "Save plan"}
        onPress={() =>
          d.automatic
            ? confirm(
                "Enable automatic entries?",
                "All occurrences from the first due date through today will be added to your ledger.",
                submit,
              )
            : submit()
        }
      />
      <Button quiet label="Cancel" onPress={close} />
    </>
  );
}
export function GoalCard({
  g,
  open = false,
}: {
  open?: boolean;
  g: ReturnType<typeof goals>[number];
}) {
  const { sql, fmt, run } = usePlan(),
    c = useColors(),
    editor = useSheet((s) => s.editor),
    [raw, set] = useState("");
  const { back, key } = useSheet();
  const hidden = useStyle().balances === "Hidden";

  const available = unallocated(sql, g.account);
  const Icon = icons[g.icon as keyof typeof icons] ?? Landmark;
  const tint = c[colours[g.colour as keyof typeof colours] ?? "clay"];
  const posting = useRef(false);
  function fill(value: string) {
    posting.current = false;
    set(value);
  }
  function move(out: boolean) {
    if (posting.current) return;
    run(() => {
      const complete = contribute(sql, g.id, raw, out, today());
      posting.current = true;
      set("");
      if (!complete) saved(out ? "Allocation withdrawn" : "Savings updated");
      if (complete) saved("Savings goal fully funded");
    });
  }
  return (
    <FormGroup>
      <Row>
        <View
          style={{
            padding: 11,
            backgroundColor: tint + "1D",
            borderRadius: 14,
          }}
        >
          <Icon color={tint} size={25} />
        </View>
        <View style={{ flex: 1 }}>
          <Type kind="section">{g.name}</Type>
        </View>
        <Type kind="button">{String(g.percent)}%</Type>
      </Row>
      <Type tone="sub" kind="small">
        {g.wallet} · {g.priority} priority · {g.due}
      </Type>
      <View style={{ height: 8, borderRadius: 5, backgroundColor: c.line }}>
        <View
          style={{
            width: `${g.width}%`,
            height: 8,
            borderRadius: 5,
            backgroundColor: tint,
          }}
        />
      </View>
      <Type>{hidden ? "••••" : fmt(g.total) + " of " + fmt(g.target)}</Type>
      {g.remaining > 0n ? (
        <>
          <Type tone="accent">
            {hidden
              ? "Saving in progress"
              : fmt(g.remaining) + " left · " + fmt(g.suggested) + " per month"}
          </Type>
          <Type kind="small" tone="sub">
            {g.estimate
              ? "At this pace, funded by " + g.estimate
              : "An estimate appears after a full day of saving."}
          </Type>
        </>
      ) : (
        <Type tone="accent">Fully funded</Type>
      )}
      {!hidden && available < 0n && (
        <Type tone="accent">
          Your allocations exceed this account balance by {fmt(-available)}.
          Withdraw an allocation or replenish the account.
        </Type>
      )}
      {!!g.notes && <Type>{g.notes}</Type>}
      {!open && (
        <OptionRow
          icon={PiggyBank}
          label="Manage savings"
          onPress={() => editor("Goal details", g.id)}
        />
      )}
      {open && (
        <>
          <Type kind="small" tone="sub">
            Unallocated in {g.wallet} · {hidden ? "••••" : fmt(available)}
          </Type>
          <Field
            label="Allocation amount"
            keyboardType="decimal-pad"
            placeholder="0.00"
            value={raw}
            onChangeText={fill}
          />
          {!hidden && !g.archived && available > 0n && g.remaining > 0n && (
            <Row>
              {g.suggested > 0n &&
                g.suggested < g.remaining &&
                g.suggested < available && (
                  <Button
                    quiet
                    label="Monthly target"
                    onPress={() => fill(decimal(g.suggested))}
                  />
                )}
              <Button
                quiet
                label={
                  available >= g.remaining ? "Fill remaining" : "Use available"
                }
                onPress={() =>
                  fill(
                    decimal(available >= g.remaining ? g.remaining : available),
                  )
                }
              />
            </Row>
          )}
          {!!g.archived && (
            <Type tone="sub">Restore this account to add savings.</Type>
          )}
          <Row>
            {g.remaining > 0n && !g.archived && (
              <Button
                disabled={!raw.trim()}
                label="Contribute"
                onPress={() => move(false)}
              />
            )}
            {g.total > 0 && (
              <Button
                quiet
                disabled={!raw.trim()}
                label="Withdraw"
                onPress={() => move(true)}
              />
            )}
          </Row>
          <Reminder
            on={!!g.reminder}
            change={(v) =>
              run(() => {
                sql.runSync(
                  "UPDATE goals SET reminder=?,updated=? WHERE id=?",
                  +v,
                  Date.now(),
                  g.id,
                );
              })
            }
          />
          {sql
            .getAllSync<{ id: string; day: string; amount: number }>(
              "SELECT * FROM contributions WHERE goal=? ORDER BY rowid DESC",
              g.id,
            )
            .map((row) => (
              <Type key={row.id} kind="small">
                {row.day} · {hidden ? "••••" : fmt(row.amount)}
              </Type>
            ))}
          <Button
            quiet
            label="Edit goal"
            onPress={() => editor("Edit goal", g.id)}
          />
          <Button
            quiet
            destructive
            label="Delete goal"
            onPress={() =>
              confirm(
                "Delete " + g.name + "?",
                "This permanently removes its contribution history and releases the allocation. Account balances and transactions will stay unchanged.",
                () =>
                  run(() => {
                    deleteGoal(sql, g);
                    back(key);
                    saved("Goal deleted");
                  }),
              )
            }
          />
        </>
      )}
    </FormGroup>
  );
}
export function PaymentCard({
  item: p,
  open = false,
}: {
  open?: boolean;
  item: Plan;
}) {
  const { sql, run, fmt } = usePlan(),
    c = useColors(),
    editor = useSheet((s) => s.editor),
    [raw, set] = useState("");
  const loan = debt(p.kind),
    active = p.state === "Active",
    list = open ? payments(sql, p.id) : [];
  const label = loan
    ? p.kind === "Lent"
      ? "Record received"
      : "Record repayment"
    : "Mark paid";
  return (
    <View
      style={{
        borderTopWidth: 1,
        borderColor: c.line,
        paddingVertical: 16,
        gap: 10,
      }}
    >
      <Row>
        <View style={{ flex: 1 }}>
          <Type kind="section">{p.name}</Type>
        </View>
        <Type kind="button">{fmt(p.amount - p.paid)}</Type>
      </Row>
      <Type tone="sub" kind="small">
        {p.kind} · {p.wallet} · {loan ? "Principal " + fmt(p.amount) : p.cycle}
        {p.automatic ? " · Auto-record" : ""}
      </Type>
      <Type tone={active && p.due <= today() ? "accent" : "sub"}>
        {active
          ? (p.due < today() ? "Overdue since " : "Due ") + p.due
          : p.state}
        {p.archived ? " · Account archived" : ""}
      </Type>
      {active && loan && (
        <Field
          label="Partial payment · blank for full balance"
          value={raw}
          onChangeText={set}
          keyboardType="decimal-pad"
        />
      )}
      <Row>
        {active && (
          <Button
            label={label}
            onPress={() =>
              confirm(
                label + "?",
                (raw || fmt(p.amount - p.paid)) +
                  " · " +
                  p.wallet +
                  " · " +
                  today(),
                () =>
                  run(() => {
                    pay(sql, p, today(), raw);
                    set("");
                  }),
              )
            }
          />
        )}
        {!open && (
          <Button
            quiet
            label="Details"
            onPress={() => editor("Plan details", p.id)}
          />
        )}
      </Row>
      {open && (
        <>
          {(active || p.state === "Paused") && (
            <>
              <Reminder
                on={!!p.reminder}
                change={(v) =>
                  run(() => {
                    sql.runSync(
                      "UPDATE obligations SET reminder=?,updated=? WHERE id=?",
                      +v,
                      Date.now(),
                      p.id,
                    );
                  })
                }
              />
              <Row>
                {!loan && (
                  <Button
                    quiet
                    label={active ? "Pause" : "Resume"}
                    onPress={() =>
                      active
                        ? run(() => state(sql, p.id, "Paused"))
                        : confirm(
                            "Resume payments?",
                            "Past recurring dates will be skipped.",
                            () =>
                              run(() => state(sql, p.id, "Active", today())),
                          )
                    }
                  />
                )}
                <Button
                  quiet
                  label="Cancel plan"
                  onPress={() =>
                    confirm(
                      "Cancel this plan?",
                      "History will stay. No more entries or reminders will be created.",
                      () => run(() => state(sql, p.id, "Cancelled")),
                    )
                  }
                />
              </Row>
            </>
          )}
          <Type kind="label">Payment history</Type>
          {!list.length && <Type tone="sub">No payments recorded.</Type>}
          {list.map((row) => (
            <Type key={row.id}>
              {row.day} · {fmt(row.amount)}
            </Type>
          ))}
          {!!list.length && (
            <Button
              quiet
              label="Undo last payment"
              onPress={() =>
                confirm(
                  "Undo payment?",
                  "This removes the linked ledger entry. Automatic recording will pause.",
                  () => run(() => undo(sql, p.id, list[0]!.id)),
                )
              }
            />
          )}
        </>
      )}
    </View>
  );
}
export function PlanPage() {
  const { mode, target, back, key, show } = useSheet();
  const { sql, wallets } = usePlan();
  if (mode === "Plan details") {
    const item = plans(sql).find((p) => p.id === target);
    return item ? (
      <PaymentCard item={item} open />
    ) : (
      <Type>Plan unavailable.</Type>
    );
  }
  const goal = target
    ? goals(sql, today()).find((g) => g.id === target)
    : undefined;
  if (target && !goal) return <Type>Goal unavailable.</Type>;
  if (mode === "Goal details" && goal) return <GoalCard g={goal} open />;
  if (!wallets.some((w) => !w.archived))
    return <Button label="Add account" onPress={() => show("Account")} />;
  return (
    <Create
      section={
        mode === "New debt"
          ? "Debts"
          : mode === "New payment plan"
            ? "Bills"
            : "Savings"
      }
      goal={goal}
      close={() => back(key)}
    />
  );
}
export function Plans() {
  const show = useSheet((s) => s.show);
  const { sql, wallets, fmt } = usePlan();
  const [section, set] = useState("Savings");
  const saving = section === "Savings",
    loan = section === "Debts",
    list = plans(sql).filter((p) => debt(p.kind) === loan),
    summary = costs(list),
    targets = goals(sql, today());

  return (
    <>
      <Choices
        values={["Savings", "Bills", "Debts"]}
        value={section}
        set={set}
      />
      {saving ? (
        <>
          <Picture id="savings" ratio={3.04} />
          <Row>
            <View style={{ flex: 1 }}>
              <Type kind="section">
                {targets.length ? "Your goals" : "Start saving"}
              </Type>
            </View>
            {wallets.some((w) => !w.archived) && (
              <Button
                icon={Plus}
                label="New goal"
                onPress={() => show("New goal")}
              />
            )}
          </Row>
          <Type tone="sub" kind="small">
            Set money aside without changing your account balance.
          </Type>
        </>
      ) : loan ? (
        <>
          <Picture id="debts" ratio={3.04} />
          <Type kind="section">Borrowed & lent</Type>
          <Row>
            {(["Borrowed", "Lent"] as const).map((k) => (
              <View key={k} style={{ flexGrow: 1, gap: 4 }}>
                <Type kind="small" tone="sub">
                  {k === "Borrowed" ? "You owe" : "Owed to you"}
                </Type>
                <Type kind="section">
                  {fmt(
                    list
                      .filter((p) => p.kind === k && p.state === "Active")
                      .reduce(
                        (total, p) => total + BigInt(p.amount - p.paid),
                        0n,
                      ),
                  )}
                </Type>
              </View>
            ))}
          </Row>
        </>
      ) : (
        <>
          <Picture id="bills" ratio={3.04} />
          <Type kind="section">Bills & subscriptions</Type>
          <Type kind="small" tone="sub">
            Active subscriptions · estimated average
          </Type>
          <Type kind="section">{fmt(summary.monthly)} / month</Type>
          <Type tone="sub">{fmt(summary.annual)} / year</Type>
        </>
      )}
      {wallets.some((w) => !w.archived) ? (
        saving ? null : (
          <Button
            icon={Plus}
            label={loan ? "New debt" : "New payment plan"}
            onPress={() => show(loan ? "New debt" : "New payment plan")}
          />
        )
      ) : (
        <Button label="Add account" onPress={() => show("Account")} />
      )}
      {saving && !targets.length && wallets.some((w) => !w.archived) && (
        <Type tone="sub">
          No goals yet. Choose New goal to set a target and start saving.
        </Type>
      )}
      {saving
        ? targets.map((g) => <GoalCard key={g.id} g={g} />)
        : list.map((p) => <PaymentCard key={p.id} item={p} />)}
    </>
  );
}
export function Upcoming() {
  const hidden = useStyle().balances === "Hidden";
  const { sql, fmt } = usePlan(),
    day = today();
  const due = plans(sql).filter(
    (p) => p.state === "Active" && p.due <= plus(day, 7),
  );
  if (!due.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Type kind="section">Due soon & overdue</Type>
      {due.map((p) => (
        <Type key={p.id} kind="small">
          {p.due} · {p.name} · {hidden ? "••••" : fmt(p.amount - p.paid)}
          {p.kind === "Lent" ? " incoming" : ""}
        </Type>
      ))}
    </View>
  );
}
export function Trend({ month }: { month: string }) {
  const { sql, fmt } = usePlan(),
    c = useColors(),
    data = analytics(sql, month, today()),
    [index, set] = useState(0);
  return (
    <View style={{ gap: 10 }}>
      <Type kind="section">Daily spending</Type>
      <View
        style={{
          height: 84,
          flexDirection: "row",
          alignItems: "flex-end",
          gap: 3,
        }}
      >
        {data.points.map((point, i) => (
          <View
            key={point.day}
            style={{
              flex: 1,
              height: Math.max(2, point.height),
              backgroundColor:
                index === i ? c.accent : point.height ? c.clay : c.line,
              borderRadius: 3,
            }}
          />
        ))}
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Pressable
          accessibilityLabel="Previous day"
          accessibilityRole="button"
          style={{ minHeight: 48, width: 48, justifyContent: "center" }}
          onPress={() =>
            set((index + data.points.length - 1) % data.points.length)
          }
        >
          <Type kind="section">‹</Type>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Type kind="small">
            {data.points[index]?.day} · {fmt(data.points[index]?.value ?? 0n)}
          </Type>
        </View>
        <Pressable
          accessibilityLabel="Next day"
          accessibilityRole="button"
          style={{
            minHeight: 48,
            width: 48,
            justifyContent: "center",
            alignItems: "flex-end",
          }}
          onPress={() => set((index + 1) % data.points.length)}
        >
          <Type kind="section">›</Type>
        </Pressable>
      </View>
      <Type tone="sub" kind="small">
        Previous month · {fmt(data.previous)} spent
      </Type>
      <Type tone="sub" kind="small">
        Daily average · {data.average === null ? "—" : fmt(data.average)} Cash
        saved · {data.rate === null ? "—" : String(data.rate) + "%"}
      </Type>
    </View>
  );
}
