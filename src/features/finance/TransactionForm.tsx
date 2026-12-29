import { displayDate } from "../../core/dateInput";
import { commitTime } from "../../core/timeInput";
import {
  Check,
  Wallet,
  Tags,
  CalendarDays,
  AlignLeft,
  Plus,
} from "lucide-react-native";
import { getDocumentAsync } from "expo-document-picker";
import { saved } from "../../shared/feedback";
import { local } from "../../core/local";
import { addAccount } from "../../core/database";
import { useState, useRef } from "react";
import { Alert, Image, View } from "react-native";
import { useSession, useSheet, localDay } from "../../core/session";
import {
  Category,
  linked,
  money,
  Transaction,
  Kind,
  Draft,
  methods,
  kinds,
  decimal,
  categorySave,
  recentPurposes,
  message,
  saveTransaction,
  remove,
} from "../../core/ledger";
import {
  FormGroup,
  OptionRow,
  Button,
  Type,
  Dropdown,
  Choices,
  Field,
} from "../../shared/ui";
import { AccountForm } from "../Setup";

export function Pick({
  label,
  list,
  value,
  set,
  empty,
}: {
  label: string;
  list: Category[];
  value: string;
  set: (value: string) => void;
  empty?: string;
}) {
  const names = new Map(list.map((x) => [x.id, x.name]));
  if (empty) names.set("", empty);
  return (
    <Dropdown
      label={label}
      values={[...(empty ? [""] : []), ...list.map((x) => x.id)]}
      value={value}
      set={set}
      nameOf={(v) => names.get(v) ?? ""}
    />
  );
}
export function confirmDelete(label: string, apply: () => void) {
  Alert.alert("Delete " + label + "?", "This cannot be undone.", [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: apply },
  ]);
}
export function TransactionForm({
  kind,
  receipt = false,
  entry,
  duplicate,
  done,
}: {
  kind: Kind;
  receipt?: boolean;
  entry?: Transaction;
  duplicate: boolean;
  done: () => void;
}) {
  const { c, p, wallets, refresh } = useSession(),
    sql = c.sql,
    { show, back, key } = useSheet();
  const [photo, setPhoto] = useState("");
  const project = useSheet((s) => s.initialProject);
  const active = wallets.filter((w) => !w.archived),
    preferred = local(sql).account,
    first = active.find((a) => a.id === preferred) ?? active[0],
    editing = entry && !duplicate;
  const now = new Date();
  const [d, set] = useState<Draft>(() => ({
    kind,
    amount: entry ? decimal(entry.amount) : "",
    account: entry?.account ?? first?.id ?? "",
    destination: entry?.destination ?? "",
    category: entry?.category ?? "",
    method: entry?.method ?? (first?.kind === "Cash" ? "Cash" : "UPI"),
    day: editing ? entry.day : localDay(now),
    time: editing ? entry.time : now.toTimeString().slice(0, 5),
    description: entry?.description ?? "",
    tags: entry?.tags ?? "",
  }));
  const { step, openStep, back: goBack } = useSheet(),
    [name, rename] = useState(""),
    [error, warn] = useState(""),
    saving = useRef(false);
  function change(next: Partial<Draft>) {
    set({ ...d, ...next });
    warn("");
  }
  const categories = sql.getAllSync<Category>(
    "SELECT id,name FROM categories ORDER BY name",
  );
  const quick = d.kind === "Expense" && !entry && !receipt && !project;

  const suggestions = quick ? recentPurposes(sql, d.account) : [];
  function save() {
    if (quick && !d.description.trim() && !d.category)
      return warn("Add a purpose or choose a category.");
    if (saving.current) return;
    saving.current = true;
    const next = { ...d, time: commitTime(d.time) };
    if (next.time !== d.time) set(next);
    try {
      saveTransaction(sql, next, editing ? entry.id : undefined, project);
    } catch (e) {
      saving.current = false;
      warn(message(e));
      return;
    }
    saved(editing ? "Entry updated" : kind + " recorded");
    done();
  }
  if (editing && linked(sql, entry.id))
    return (
      <>
        <Type kind="section">{entry.description}</Type>
        <Type>
          {money(p.currency, entry.amount)} · {entry.source}
        </Type>
        <Type tone="sub">
          {entry.day} · {entry.tags}
        </Type>
        <Type>
          This entry is linked to a payment. Open Finance → Plans and use
          Details to undo the most recent payment.
        </Type>
      </>
    );
  if (!active.length && !entry)
    return (
      <>
        <Type>Create an account to record your first entry.</Type>
        <AccountForm
          cancel={() => back(key)}
          save={(a) => {
            addAccount(c, p, a);
            refresh();
            const created = sql.getFirstSync<{ id: string }>(
              "SELECT id FROM accounts WHERE archived=0 ORDER BY rowid DESC LIMIT 1",
            );
            if (created) change({ account: created.id });
          }}
        />
      </>
    );
  const options = active.map((a) => ({
    id: a.id,
    name: a.name + " · " + a.kind,
  }));
  const destinations = options.filter((a) => a.id !== d.account);
  if (step === "Account" || step === "From" || step === "To") {
    const to = step === "To";
    return (
      <FormGroup>
        {(to ? destinations : options).map((x) => (
          <Button
            key={x.id}
            label={x.name}
            selected={x.id === (to ? d.destination : d.account)}
            onPress={() => {
              change(
                to
                  ? { destination: x.id }
                  : {
                      account: x.id,
                      ...(quick
                        ? {
                            method:
                              active.find((a) => a.id === x.id)?.kind === "Cash"
                                ? "Cash"
                                : "UPI",
                          }
                        : {}),
                      destination: x.id === d.destination ? "" : d.destination,
                    },
              );
              goBack(key);
            }}
          />
        ))}
      </FormGroup>
    );
  }
  if (step === "Category")
    return (
      <>
        <Button
          icon={Plus}
          quiet
          label="New category"
          onPress={() => openStep("New category")}
        />
        <FormGroup>
          {[{ id: "", name: "Uncategorized" }, ...categories].map((x) => (
            <Button
              key={x.id}
              label={x.name}
              selected={x.id === d.category}
              onPress={() => {
                change({ category: x.id });
                goBack(key);
              }}
            />
          ))}
        </FormGroup>
      </>
    );
  if (step === "New category")
    return (
      <>
        <FormGroup>
          <Field
            label="New category"
            icon={Tags}
            maxLength={48}
            value={name}
            onChangeText={rename}
          />
          {!!error && <Type tone="accent">{error}</Type>}
        </FormGroup>
        <Button
          label="Create category"
          icon={Check}
          onPress={() => {
            try {
              change({ category: categorySave(sql, name) });
              rename("");
              refresh();
              goBack(key);
            } catch (e) {
              warn(message(e));
            }
          }}
        />
      </>
    );
  if (step)
    return (
      <>
        <Type kind="small">Entry type</Type>
        <Choices
          values={project ? ["Income", "Expense", "Refund"] : kinds}
          value={d.kind}
          set={(kind) => change({ kind })}
        />
        <Type kind="small">Payment method</Type>
        <Choices
          values={methods}
          value={d.method}
          set={(method) => change({ method })}
        />
        <Field
          label="Date (DD-MM-YYYY)"
          value={d.day}
          onChangeText={(day) => change({ day })}
        />
        <Field
          label="Time (HH:MM)"
          value={d.time}
          onChangeText={(time) => change({ time })}
        />
        <Field
          label="Tags"
          placeholder="work, travel"
          value={d.tags}
          maxLength={240}
          onChangeText={(tags) => change({ tags })}
        />
        <Button label="Done" onPress={() => goBack()} />
      </>
    );
  return (
    <>
      {receipt && (
        <>
          <Button
            label={photo ? "Change receipt photo" : "Choose receipt photo"}
            quiet
            onPress={async () => {
              try {
                const result = await getDocumentAsync({
                  type: "image/*",
                  copyToCacheDirectory: false,
                });
                if (!result.canceled) setPhoto(result.assets[0]!.uri);
              } catch {
                Alert.alert("Unable to open receipt");
              }
            }}
          />
          {!!photo && (
            <Image
              accessibilityLabel="Receipt"
              source={{ uri: photo }}
              resizeMode="contain"
              style={{ width: "100%", height: 235 }}
            />
          )}
          <Type kind="small" tone="sub">
            Enter the expense from the photo. The image is only displayed while
            this form is open.
          </Type>
        </>
      )}
      {!!project && (
        <Type kind="small" tone="sub">
          Linked to{" "}
          {
            sql.getFirstSync<{ name: string }>(
              "SELECT name FROM projects WHERE id=?",
              project,
            )?.name
          }
          .{" "}
          {d.kind === "Income"
            ? "Enter the amount received, including any advance or partial payment."
            : "Record the actual cost or refund."}
        </Type>
      )}
      <FormGroup>
        <Field
          prefix={p.currency === "INR" ? "₹" : p.currency}
          autoFocus={quick && !d.amount}
          emphasis="amount"
          label={"Amount · " + p.currency}
          keyboardType={
            d.kind === "Adjustment" ? "numbers-and-punctuation" : "decimal-pad"
          }
          value={d.amount}
          placeholder="0.00"
          onChangeText={(amount) => change({ amount })}
        />
        {d.kind === "Adjustment" && (
          <Type tone="sub">
            Use a minus sign to decrease the balance. Corrections stay out of
            cash flow.
          </Type>
        )}
        {quick && (
          <>
            <Field
              label="What was it for?"
              value={d.description}
              placeholder="Lunch, petrol, groceries…"
              maxLength={240}
              onChangeText={(description) => change({ description })}
            />
            {!d.description && suggestions.length > 0 && (
              <>
                <Type kind="small" tone="sub">
                  Use a recent purpose and payment method
                </Type>
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}
                >
                  {suggestions.map((x) => (
                    <Button
                      key={x.description}
                      quiet
                      label={x.description.slice(0, 24)}
                      onPress={() =>
                        change({
                          description: x.description,
                          method: x.method,
                          category: x.category ?? "",
                        })
                      }
                    />
                  ))}
                </View>
              </>
            )}
            <OptionRow
              icon={Tags}
              label="Category"
              detail={
                categories.find((x) => x.id === d.category)?.name ?? "Optional"
              }
              onPress={() => openStep("Category")}
            />
            <Type kind="small" tone="sub">
              {options.find((x) => x.id === d.account)?.name} · {d.method} ·{" "}
              {displayDate(d.day)}
            </Type>
            {!!error && <Type tone="accent">{error}</Type>}
            <Button icon={Check} label="Save expense" onPress={save} />
          </>
        )}
      </FormGroup>

      <View style={{ gap: 9 }}>
        <OptionRow
          icon={Wallet}
          label={d.kind === "Transfer" ? "From" : "Account"}
          detail={
            options.find((x) => x.id === d.account)?.name ?? "Choose account"
          }
          onPress={() => openStep(d.kind === "Transfer" ? "From" : "Account")}
        />
        {d.kind === "Transfer" ? (
          destinations.length ? (
            <OptionRow
              icon={Wallet}
              label="To"
              detail={
                destinations.find((x) => x.id === d.destination)?.name ??
                "Choose destination"
              }
              onPress={() => openStep("To")}
            />
          ) : (
            <Type tone="accent">
              A transfer needs two active accounts. Add another in Finance.
            </Type>
          )
        ) : (
          !quick && (
            <OptionRow
              icon={Tags}
              label="Category"
              detail={
                categories.find((x) => x.id === d.category)?.name ??
                "Uncategorized"
              }
              onPress={() => openStep("Category")}
            />
          )
        )}
        <OptionRow
          icon={CalendarDays}
          label="Payment & date"
          detail={d.method + " · " + displayDate(d.day)}
          onPress={() => openStep("Entry options")}
        />
      </View>
      {!quick && (
        <FormGroup>
          <Field
            icon={AlignLeft}
            label="Description"
            placeholder="Optional"
            maxLength={240}
            value={d.description}
            onChangeText={(description) => change({ description })}
          />
        </FormGroup>
      )}
      {!quick && !!error && <Type tone="accent">{error}</Type>}
      {!quick && (
        <Button
          icon={Check}
          label={editing ? "Save changes" : "Save " + d.kind.toLowerCase()}
          onPress={save}
        />
      )}
      {editing && (
        <>
          <Button
            quiet
            label="Duplicate"
            onPress={() => {
              show(entry.kind, entry, true);
            }}
          />
          <Button
            quiet
            destructive
            label="Delete entry"
            onPress={() =>
              confirmDelete("this entry", () => {
                try {
                  remove(sql, "ledger", entry.id);
                  saved("Entry deleted");
                  done();
                } catch (e) {
                  warn(message(e));
                }
              })
            }
          />
        </>
      )}
    </>
  );
}
