import { Emblem, RecordRow, SmallAction } from "../shared/Records";
import { Label, row } from "../shared/Mobile";
import {
  Users,
  BriefcaseBusiness,
  GraduationCap,
  BookOpen,
  Plus,
  CalendarDays,
  FileText,
  SquareCheck,
  Search,
  ChevronLeft,
} from "lucide-react-native";
import { WritingField, Correspondence } from "../shared/WriteAssist";
import { noteLabels } from "../core/notes";
import { clockText } from "../core/appearance";
import {
  useStyle,
  useColors,
  FormGroup,
  Button,
  Field,
  Picture,
  Row,
  Type,
  Choices,
} from "../shared/ui";
import { useState } from "react";
import { Alert, Linking, View, Pressable } from "react-native";
import { localDay, useSession, useSheet } from "../core/session";
import { money, message } from "../core/ledger";
import { stages as projectStages, levels, colours, icons } from "../core/tasks";
import { active, display } from "../core/focus";
import { transaction } from "../core/search";
import {
  activity,
  Appointment,
  Area,
  areaOf,
  available,
  clientBlank,
  clients,
  listWork,
  profit,
  resource,
  saveClient,
  saveWork,
  Section,
  sections,
  stages,
  statuses,
  Work,
  workDraft,
} from "../core/work";
import { Links, Notes, Attachments } from "./tasks/Editor";
import { Pick } from "./finance/TransactionForm";

const areas = {
  Client: { icon: Users, name: "Clients", color: "sky" },
  Freelance: { icon: BriefcaseBusiness, name: "Freelance", color: "accent" },
  Application: { icon: GraduationCap, name: "Applications", color: "lavender" },
  Learning: { icon: BookOpen, name: "Learning", color: "sage" },
} as const;
const labels = {
  Client: "client",
  Freelance: "freelance project",
  Learning: "learning goal",
  Application: "application",
};
function openURL(url: string) {
  Linking.openURL(url).catch(() => Alert.alert("Could not open link."));
}
export function Workspace({
  section,
  target,
}: {
  section?: Section;
  target?: string;
}) {
  const {
      c: { sql },
    } = useSession(),
    { editor, show } = useSheet();
  const [tab, select] = useState<Section>(section ?? "Client"),
    [query, filter] = useState(""),
    [limit, more] = useState(20),
    c = useColors();
  if (section)
    return (
      <>
        <SmallAction
          icon={ChevronLeft}
          label="All workspaces"
          onPress={() => show("Workspace")}
        />
        {section === "Client" ? (
          <ClientForm id={target} />
        ) : (
          <RecordPanel area={section} id={target} />
        )}
      </>
    );
  const rows =
    tab === "Client"
      ? clients(sql).map((c) => ({
          id: c.id,
          name: c.name,
          sub: c.business,
          status: c.status,
        }))
      : listWork(sql, tab).map((p) => ({
          id: p.id,
          name: p.name,
          sub: [p.detail, p.deadline && "Due " + p.deadline]
            .filter(Boolean)
            .join(" · "),
          status: p.status,
        }));
  const matches = rows.filter((r) =>
    (r.name + " " + r.sub + " " + r.status)
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <>
      <Picture
        id={
          tab === "Learning"
            ? "books"
            : tab === "Application"
              ? "desk"
              : "project"
        }
        ratio={4.3}
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {sections.map((k) => {
          const a = areas[k],
            active = tab === k;
          return (
            <Pressable
              key={k}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => {
                select(k);
                filter("");
                more(20);
              }}
              style={{
                flexGrow: 1,
                flexBasis: "46%",
                padding: 12,
                borderRadius: 17,
                gap: 7,
                borderWidth: 1,
                borderColor: active ? c[a.color] : c.line,
                backgroundColor: active ? c[a.color] + "18" : c.paper,
              }}
            >
              <a.icon color={c[a.color]} size={21} />
              <Label size={15} font="Bold">
                {a.name}
              </Label>
            </Pressable>
          );
        })}
      </View>
      <View
        style={{
          ...row,
          flexWrap: "wrap",
          gap: 8,
          justifyContent: "space-between",
        }}
      >
        <Type kind="section">
          {areas[tab].name} · {matches.length}
        </Type>
        <SmallAction
          icon={Plus}
          label={"New " + labels[tab]}
          onPress={() => editor(tab)}
        />
      </View>
      {(rows.length > 5 || !!query) && (
        <Field
          label="Find a record"
          icon={Search}
          value={query}
          onChangeText={(v) => {
            filter(v);
            more(20);
          }}
        />
      )}
      {!matches.length && (
        <Type kind="italic">
          {query
            ? "No matches."
            : tab === "Client"
              ? "Add your first client to start tracking freelance payments."
              : "Your " + labels[tab] + " list is empty."}
        </Type>
      )}
      {matches.slice(0, limit).map((r) => (
        <RecordRow
          key={r.id}
          icon={areas[tab].icon}
          tint={areas[tab].color}
          title={r.name}
          detail={r.sub}
          meta={r.status}
          onPress={() => editor(tab, r.id)}
        />
      ))}
      {matches.length > limit && (
        <Button quiet label="Show more" onPress={() => more(limit + 20)} />
      )}
    </>
  );
}
function ClientForm({ id }: { id?: string }) {
  const {
      c: { sql },
      refresh,
    } = useSession(),
    { editor } = useSheet();
  const [prior] = useState(() => clients(sql).find((c) => c.id === id)),
    [d, set] = useState(prior ?? clientBlank),
    [error, warn] = useState("");
  if (id && !prior) return <Type>Client unavailable.</Type>;
  return (
    <>
      <FormGroup>
        <Type kind="section">Client details</Type>
        {(["name", "business", "phone", "email", "notes"] as const).map(
          (k, i) => (
            <WritingField
              writing={k === "notes" ? "Client message" : undefined}
              key={k}
              label={["Client name", "Business", "Phone", "Email", "Notes"][i]!}
              value={d[k]}
              multiline={k === "notes"}
              onChangeText={(v) => set({ ...d, [k]: v })}
            />
          ),
        )}
      </FormGroup>
      <Correspondence kind="Client message" />
      <Choices
        values={statuses}
        value={d.status}
        set={(status) => set({ ...d, status })}
      />
      {!!error && <Type tone="accent">{error}</Type>}
      <Button
        label="Save client"
        onPress={() => {
          try {
            const key = saveClient(sql, d, prior);
            refresh();
            if (id) useSheet.getState().show("Workspace");
            else editor("Client", key);
          } catch (e) {
            warn(message(e));
          }
        }}
      />
      {id && (
        <>
          <Type kind="section">Client projects</Type>
          <Button
            label="New freelance project"
            onPress={() => editor("Freelance", undefined, id)}
          />
          {listWork(sql, "Freelance")
            .filter((r) => r.client === id)
            .map((r) => (
              <Button
                key={r.id}
                quiet
                label={r.name}
                onPress={() => editor("Freelance", r.id)}
              />
            ))}
        </>
      )}
    </>
  );
}
function RecordPanel({ area, id }: { area: Area; id?: string }) {
  const {
      c: { sql },
    } = useSession(),
    { initialProject } = useSheet();
  const [editing, edit] = useState(!id || !areaOf(sql, id)),
    day = localDay(new Date());
  const d = workDraft(sql, area, day, id);
  if (!id && area === "Freelance" && initialProject) d.client = initialProject;
  if (editing || !id)
    return <WorkForm initial={d} id={id} saved={() => edit(false)} />;
  return <Details d={d} id={id} day={day} edit={() => edit(true)} />;
}
function WorkForm({
  initial,
  id,
  saved,
}: {
  initial: Work;
  id?: string;
  saved: () => void;
}) {
  const {
      c: { sql },
      p,
      refresh,
    } = useSession(),
    { editor } = useSheet();
  const [d, set] = useState(initial),
    [error, warn] = useState("");
  function patch(v: Partial<Work>) {
    set({ ...d, ...v });
    warn("");
  }
  function field(k: keyof Work, label: string, multiline = false) {
    return (
      <WritingField
        writing={
          k === "remarks"
            ? "Email"
            : k === "description"
              ? d.area === "Application"
                ? "Career introduction"
                : "Project description"
              : undefined
        }
        label={label}
        value={String(d[k])}
        multiline={multiline}
        onChangeText={(v) => patch({ [k]: v })}
      />
    );
  }
  const people = clients(sql);
  if (d.area === "Freelance" && !people.length)
    return (
      <>
        <Type>Start by adding the client for this project.</Type>
        <Button label="New client" onPress={() => editor("Client")} />
      </>
    );
  return (
    <>
      <FormGroup>
        <Type kind="section">{areas[d.area].name}</Type>
        {d.area === "Application" ? (
          <>
            {field("company", "Company")}
            {field("role", "Job role")}
            <Choices
              values={stages}
              value={d.stage}
              set={(stage) => patch({ stage })}
            />
            {field("applied", "Application date (DD-MM-YYYY)")}
            {field("url", "Application link")}
            {field("contact", "Contact information")}
            {field("salary", "Salary information")}
            {field("remarks", "Notes", true)}
            <Correspondence kind="Career introduction" />
            <Correspondence kind="Email" />
            {field("name", "Planner name (defaults to company and role)")}
          </>
        ) : (
          <>
            {field(
              "name",
              d.area === "Learning" ? "Learning goal" : "Project name",
            )}
            {d.area === "Learning" ? (
              <>
                {field("skill", "Skill")}
                {field("roadmap", "Roadmap", true)}
                {field("topics", "Study topics", true)}
              </>
            ) : (
              <>
                <Pick
                  label="Client"
                  list={people}
                  value={d.client}
                  set={(client) => patch({ client })}
                />
                {field("quote", "Quoted amount · " + p.currency)}
                {field("start", "Start date (DD-MM-YYYY)")}
                {field("terms", "Payment terms", true)}
                <Correspondence kind="Client message" />
                <Links
                  label="Link existing income, expenses or refunds"
                  rows={available(sql, id ?? "").map((t) => ({
                    id: t.id,
                    title: [
                      t.day,
                      t.kind,
                      money(p.currency, t.amount),
                      t.description,
                    ].join(" · "),
                  }))}
                  value={d.transactions}
                  set={(transactions) => patch({ transactions })}
                />
              </>
            )}
            <Choices
              values={projectStages}
              value={d.status}
              set={(status) => patch({ status })}
            />
          </>
        )}
      </FormGroup>
      <FormGroup>
        <Type kind="section">Details & timing</Type>
        {field("description", "Description", true)}
        {field("deadline", "Deadline (DD-MM-YYYY)")}
      </FormGroup>
      <Notes ids={d.notes} set={(notes) => patch({ notes })} />
      <Type kind="label">Planner</Type>
      <Choices
        values={levels}
        value={d.priority}
        set={(priority) => patch({ priority })}
      />
      <Choices
        values={colours}
        value={d.colour}
        set={(colour) => patch({ colour })}
      />
      <Choices values={icons} value={d.icon} set={(icon) => patch({ icon })} />
      {!!error && <Type tone="accent">{error}</Type>}
      <Button
        label={"Save " + labels[d.area]}
        onPress={() => {
          try {
            const key = saveWork(sql, d, id);
            refresh();
            if (!id) editor(d.area, key);
            else saved();
          } catch (e) {
            warn(message(e));
          }
        }}
      />
    </>
  );
}
function Details({
  d,
  id,
  day,
  edit,
}: {
  d: Work;
  id: string;
  day: string;
  edit: () => void;
}) {
  const {
      c: { sql },
      p,
    } = useSession(),
    { editor, show } = useSheet();
  const style = useStyle();
  const a = activity(sql, id),
    company = clients(sql).find((c) => c.id === d.client);
  const summary = d.area === "Freelance" ? profit(sql, id, day) : null;
  const schedule = (purpose: Appointment) => (
    <Button
      quiet
      key={purpose}
      label={purpose}
      onPress={() => editor("Event", undefined, id, day, purpose)}
    />
  );
  return (
    <>
      <FormGroup>
        <View style={{ ...row, gap: 10 }}>
          <Emblem icon={areas[d.area].icon} tint={areas[d.area].color} />
          <View style={{ flex: 1 }}>
            <Type kind="section">{d.name}</Type>
          </View>
        </View>
        <Type tone="accent">
          {[
            d.area === "Application" ? d.stage : d.status,
            d.deadline && "Due " + d.deadline,
          ]
            .filter(Boolean)
            .join(" · ")}
        </Type>
        {!!d.description && <Type>{d.description}</Type>}
        <Button quiet label={"Edit " + labels[d.area]} onPress={edit} />
      </FormGroup>
      {summary && (
        <>
          {company && (
            <Button
              quiet
              label={company.name}
              onPress={() => editor("Client", company.id)}
            />
          )}
          <Type>
            Started {d.start} · {d.terms || "No payment terms"}
          </Type>
          <Type kind="label">Realized profit</Type>
          <Type kind="title">{money(p.currency, summary.realized)}</Type>
          <Type>
            Quote {money(p.currency, summary.quote)} · Received{" "}
            {money(p.currency, summary.received)}
          </Type>
          <Type>
            Outstanding {money(p.currency, summary.outstanding)} · Net costs{" "}
            {money(p.currency, summary.cost)}
          </Type>
          {summary.credit > 0n && (
            <Type>Overpayment {money(p.currency, summary.credit)}</Type>
          )}
          <Type>Estimated profit {money(p.currency, summary.estimated)}</Type>
          <Type kind="small" tone="sub">
            Estimate uses the quote less costs to date. Future entries are
            excluded from totals.
          </Type>
          <Row>
            <Button
              label="Record payment"
              onPress={() => editor("Income", undefined, id)}
            />
            <Button
              quiet
              label="Add expense"
              onPress={() => editor("Expense", undefined, id)}
            />
          </Row>
          {schedule("Payment reminder")}
          {summary.entries.map((t) => (
            <Button
              key={t.id}
              quiet
              label={[
                t.day,
                t.kind,
                money(p.currency, t.amount),
                t.description,
              ].join(" · ")}
              onPress={() => {
                const entry = transaction(sql, t.id);
                if (entry) show(entry.kind, entry);
              }}
            />
          ))}
        </>
      )}
      {d.area === "Application" && (
        <>
          <Type>
            {[d.company, d.role, d.applied, d.contact, d.salary, d.remarks]
              .filter(Boolean)
              .join("\n")}
          </Type>
          {!!d.url && (
            <Button
              label="Open application"
              quiet
              onPress={() => openURL(d.url)}
            />
          )}
          <Row>
            {schedule("Interview")}
            {schedule("Follow-up")}
          </Row>
        </>
      )}
      {d.area === "Learning" && (
        <>
          <Type>
            {[d.skill, d.roadmap, d.topics].filter(Boolean).join("\n")}
          </Type>
          <Type>Study time · {display(a.focus)} in saved sessions</Type>
          <Row>
            {schedule("Study block")}
            <Button
              label={active(sql) ? "Open active timer" : "Start study focus"}
              onPress={() => editor("Focus", undefined, id)}
            />
          </Row>
          <Resources id={id} rows={a.resources} />
        </>
      )}
      <Type kind="section">Schedule</Type>
      {!a.events.length && <Type tone="sub">No events scheduled.</Type>}
      {a.events.map((e) => (
        <RecordRow
          icon={CalendarDays}
          tint="sky"
          key={e.id}
          title={e.title}
          detail={[e.start, clockText(e.starts, style.clock)]
            .filter(Boolean)
            .join(" · ")}
          onPress={() => editor("Event", e.id)}
        />
      ))}
      <Type kind="section">
        Tasks · {a.tasks.filter((t) => t.done).length} of {a.tasks.length}{" "}
        complete
      </Type>
      <Button
        label={
          d.area === "Application"
            ? "Add preparation task"
            : d.area === "Learning"
              ? "Add study task"
              : "Add task"
        }
        onPress={() => editor("Task", undefined, id, day)}
      />
      {a.tasks.map((t) => (
        <RecordRow
          icon={SquareCheck}
          tint="sage"
          key={t.id}
          title={t.body}
          detail={t.done ? "Done" : t.due}
          onPress={() => editor("Task", t.id)}
        />
      ))}
      {noteLabels(sql, { project: id }).map((i) => (
        <RecordRow
          icon={FileText}
          key={i.id}
          title={i.body}
          meta="Note"
          onPress={() => editor("Note", i.id)}
        />
      ))}
      {d.area !== "Learning" && (
        <>
          <Type kind="section">
            {d.area === "Freelance" ? "Contracts" : "Résumés"}
          </Type>
          <Type kind="small" tone="sub">
            Select a PDF to export an unencrypted copy to a folder you choose.
          </Type>
          <Attachments id={id} work />
        </>
      )}
      <Type kind="section">Activity</Type>
      {a.history.map((r) => (
        <Type key={r.id} kind="small">
          {localDay(new Date(r.at))} · {r.action}
        </Type>
      ))}
    </>
  );
}
function Resources({
  id,
  rows,
}: {
  id: string;
  rows: ReturnType<typeof activity>["resources"];
}) {
  const {
      c: { sql },
      refresh,
    } = useSession(),
    [name, set] = useState(""),
    [url, link] = useState(""),
    [error, warn] = useState("");
  return (
    <>
      <Type kind="section">Resources</Type>
      {rows.map((r) =>
        r.url ? (
          <Button
            quiet
            key={r.id}
            label={r.title}
            onPress={() => openURL(r.url)}
          />
        ) : (
          <Type key={r.id}>{r.title}</Type>
        ),
      )}
      <Field label="Book or resource" value={name} onChangeText={set} />
      <Field label="Web link (optional)" value={url} onChangeText={link} />
      {!!error && <Type tone="accent">{error}</Type>}
      <Button
        quiet
        label="Add resource"
        onPress={() => {
          try {
            resource(sql, id, name, url);
            set("");
            link("");
            warn("");
            refresh();
          } catch (e) {
            warn(message(e));
          }
        }}
      />
    </>
  );
}
