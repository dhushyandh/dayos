export const migrations = [
  `
CREATE TABLE profile(id TEXT PRIMARY KEY NOT NULL,created INTEGER NOT NULL, updated INTEGER NOT NULL,name TEXT NOT NULL CHECK(length(trim(name))>0),currency TEXT NOT NULL,theme TEXT NOT NULL,modules TEXT NOT NULL,lock INTEGER NOT NULL CHECK(lock IN(0,1)));
CREATE UNIQUE INDEX single_profile ON profile((1));
CREATE TABLE accounts(id TEXT PRIMARY KEY NOT NULL,created INTEGER NOT NULL,updated INTEGER NOT NULL,profile TEXT NOT NULL REFERENCES profile(id),name TEXT NOT NULL CHECK(length(trim(name))>0),kind TEXT NOT NULL,currency TEXT NOT NULL,opening INTEGER NOT NULL CHECK(typeof(opening)='integer' AND abs(opening)<=99999999999999));
CREATE INDEX account_owner ON accounts(profile,created);
CREATE TABLE entries(id TEXT PRIMARY KEY NOT NULL,created INTEGER NOT NULL,updated INTEGER NOT NULL,profile TEXT NOT NULL REFERENCES profile(id),kind TEXT NOT NULL CHECK(kind IN('Task','Note')),body TEXT NOT NULL CHECK(length(trim(body))>0),day TEXT NOT NULL,done INTEGER NOT NULL CHECK(done IN(0,1)));
CREATE INDEX entry_date ON entries(profile,day,created);
CREATE VIRTUAL TABLE entry_search USING fts5(body,content='entries',content_rowid='rowid');
CREATE TRIGGER entry_add AFTER INSERT ON entries BEGIN INSERT INTO entry_search(rowid,body) VALUES(new.rowid,new.body); END;
CREATE TRIGGER entry_remove AFTER DELETE ON entries BEGIN INSERT INTO entry_search(entry_search,rowid,body) VALUES('delete',old.rowid,old.body); END;
CREATE TRIGGER entry_edit AFTER UPDATE OF body ON entries BEGIN INSERT INTO entry_search(entry_search,rowid,body) VALUES('delete',old.rowid,old.body); INSERT INTO entry_search(rowid,body) VALUES(new.rowid,new.body); END;
`,
`
ALTER TABLE accounts ADD COLUMN archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1));
CREATE TABLE categories(
 id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK(length(trim(name)) BETWEEN 1 AND 48),
 created INTEGER NOT NULL, updated INTEGER NOT NULL
);
CREATE TABLE ledger(
 id TEXT PRIMARY KEY NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('Expense','Income','Transfer','Refund','Adjustment')),
 amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND amount BETWEEN -99999999999999 AND 99999999999999 AND amount<>0 AND (amount>0 OR kind='Adjustment')),
 account TEXT NOT NULL REFERENCES accounts(id), destination TEXT REFERENCES accounts(id),
 category TEXT REFERENCES categories(id), method TEXT NOT NULL, day TEXT NOT NULL CHECK(length(day)=10),
 time TEXT NOT NULL CHECK(length(time)=5), description TEXT NOT NULL, tags TEXT NOT NULL,
 CHECK((kind='Transfer' AND destination IS NOT NULL AND destination<>account AND category IS NULL) OR (kind<>'Transfer' AND destination IS NULL))
);
CREATE INDEX ledger_date ON ledger(day DESC,time DESC,created DESC);
CREATE INDEX ledger_source ON ledger(account,day);
CREATE INDEX ledger_destination ON ledger(destination,day);
CREATE INDEX ledger_category ON ledger(category,day);
CREATE VIEW postings AS
 SELECT id,account,CASE WHEN kind IN ('Expense','Transfer') THEN -amount ELSE amount END AS delta FROM ledger
 UNION ALL SELECT id,destination,amount FROM ledger WHERE kind='Transfer';
CREATE TABLE budgets(
 id TEXT PRIMARY KEY NOT NULL, month TEXT NOT NULL CHECK(length(month)=7),
 category TEXT REFERENCES categories(id), amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND amount BETWEEN 1 AND 99999999999999),
 created INTEGER NOT NULL, updated INTEGER NOT NULL
);
CREATE UNIQUE INDEX budget_scope ON budgets(month,ifnull(category,''));
CREATE INDEX budget_category ON budgets(category);
`,
`
CREATE TABLE goals(
 id TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL,account TEXT NOT NULL REFERENCES accounts(id),
 target INTEGER NOT NULL CHECK(typeof(target)='integer' AND target BETWEEN 1 AND 99999999999999),
 due TEXT NOT NULL,priority TEXT NOT NULL,notes TEXT NOT NULL,icon TEXT NOT NULL,colour TEXT NOT NULL,
 reminder INTEGER NOT NULL DEFAULT 0,started TEXT NOT NULL,created INTEGER NOT NULL,updated INTEGER NOT NULL);
CREATE INDEX goals_account ON goals(account);
CREATE TABLE contributions(
 id TEXT PRIMARY KEY NOT NULL,goal TEXT NOT NULL REFERENCES goals(id),amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND amount<>0),
 day TEXT NOT NULL,created INTEGER NOT NULL,updated INTEGER NOT NULL);
CREATE INDEX contributions_goal ON contributions(goal,created);
CREATE TABLE obligations(
 id TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('Subscription','Bill','Borrowed','Lent')),
 account TEXT NOT NULL REFERENCES accounts(id),category TEXT REFERENCES categories(id),
 amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND amount BETWEEN 1 AND 99999999999999),
 cycle TEXT NOT NULL CHECK(cycle IN ('Once','Weekly','Monthly','Quarterly','Yearly')),anchor TEXT NOT NULL,due TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('Active','Paused','Cancelled','Settled')),
 automatic INTEGER NOT NULL CHECK(automatic IN(0,1)),reminder INTEGER NOT NULL,
 created INTEGER NOT NULL,updated INTEGER NOT NULL,
 CHECK(kind NOT IN ('Borrowed','Lent') OR (automatic=0 AND cycle='Once')));
CREATE INDEX obligations_due ON obligations(state,due);
CREATE INDEX obligations_account ON obligations(account);
CREATE INDEX obligations_category ON obligations(category);
CREATE TABLE payments(
 id TEXT PRIMARY KEY NOT NULL,obligation TEXT NOT NULL REFERENCES obligations(id),occurrence TEXT NOT NULL,
 ledger_id TEXT NOT NULL UNIQUE REFERENCES ledger(id),created INTEGER NOT NULL,updated INTEGER NOT NULL,
 UNIQUE(obligation,occurrence));
CREATE TRIGGER protect_payment BEFORE UPDATE ON ledger WHEN EXISTS(SELECT 1 FROM payments WHERE ledger_id=old.id)
 BEGIN SELECT RAISE(ABORT,'Linked payment'); END;
ALTER TABLE budgets ADD COLUMN starts TEXT;
ALTER TABLE budgets ADD COLUMN ends TEXT;
ALTER TABLE budgets ADD COLUMN alerts INTEGER NOT NULL DEFAULT 0;
DROP INDEX budget_scope;
CREATE UNIQUE INDEX budget_scope ON budgets(month,ifnull(category,''),ifnull(starts,''),ifnull(ends,''));
CREATE INDEX budget_dates ON budgets(starts,ends);
CREATE TABLE budget_notices(budget TEXT NOT NULL REFERENCES budgets(id) ON DELETE CASCADE,threshold INTEGER NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(budget,threshold));
`,
`
CREATE TABLE projects(
 id TEXT PRIMARY KEY NOT NULL, name TEXT COLLATE NOCASE NOT NULL UNIQUE CHECK(length(trim(name))>0),
 description TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('Personal','Freelance','Education','Work')),
 deadline TEXT NOT NULL, priority TEXT NOT NULL, colour TEXT NOT NULL, icon TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('Active','On hold','Finished')), created INTEGER NOT NULL,updated INTEGER NOT NULL);
CREATE INDEX project_deadline ON projects(status,deadline);
CREATE TABLE task_details(
 id TEXT PRIMARY KEY NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
 description TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'To do' CHECK(status IN ('Inbox','To do','In progress','Cancelled')),
 priority TEXT NOT NULL DEFAULT 'Normal' CHECK(priority IN ('Low','Normal','High','Urgent')),
 start TEXT NOT NULL DEFAULT '',due TEXT NOT NULL DEFAULT '',minutes INTEGER NOT NULL DEFAULT 0 CHECK(minutes BETWEEN 0 AND 99999),
 project TEXT REFERENCES projects(id), repeat_rule TEXT NOT NULL DEFAULT 'Never' CHECK(repeat_rule IN ('Never','Daily','Weekdays','Weekly','Monthly','Yearly')),
 anchor TEXT NOT NULL DEFAULT '',remind TEXT NOT NULL DEFAULT '',position INTEGER NOT NULL,
 completed INTEGER, predecessor TEXT UNIQUE REFERENCES task_details(id) ON DELETE SET NULL,pristine INTEGER NOT NULL DEFAULT 0);
CREATE INDEX task_schedule ON task_details(due,status);
CREATE INDEX task_project ON task_details(project,position);
CREATE INDEX task_completion ON task_details(completed);
INSERT INTO task_details(id,due,position,completed) SELECT id,day,rowid,CASE WHEN done=1 THEN updated END FROM entries WHERE kind='Task';
CREATE TRIGGER task_default AFTER INSERT ON entries WHEN new.kind='Task' BEGIN
 INSERT INTO task_details(id,due,position,completed) VALUES(new.id,new.day,(SELECT coalesce(max(position),0)+1 FROM task_details),CASE WHEN new.done=1 THEN new.updated END);
END;
CREATE INDEX task_position ON task_details(position);
CREATE TABLE subtasks(id TEXT PRIMARY KEY NOT NULL,task TEXT NOT NULL REFERENCES task_details(id) ON DELETE CASCADE,
 title TEXT NOT NULL CHECK(length(trim(title))>0),done INTEGER NOT NULL CHECK(done IN (0,1)),position INTEGER NOT NULL,created INTEGER NOT NULL,updated INTEGER NOT NULL);
CREATE INDEX subtask_task ON subtasks(task,position);
CREATE TABLE task_labels(task TEXT NOT NULL REFERENCES task_details(id) ON DELETE CASCADE,label TEXT NOT NULL COLLATE NOCASE,PRIMARY KEY(task,label));
CREATE INDEX task_label_lookup ON task_labels(label);
CREATE TABLE task_notes(task TEXT NOT NULL REFERENCES task_details(id) ON DELETE CASCADE,note TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,PRIMARY KEY(task,note));
CREATE INDEX task_note_lookup ON task_notes(note);
CREATE TABLE project_notes(project TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,note TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,PRIMARY KEY(project,note));
CREATE INDEX project_note_lookup ON project_notes(note);
CREATE TABLE project_ledger(project TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,entry TEXT NOT NULL UNIQUE REFERENCES ledger(id) ON DELETE CASCADE,PRIMARY KEY(project,entry));
CREATE TABLE task_files(id TEXT PRIMARY KEY NOT NULL,task TEXT NOT NULL REFERENCES task_details(id) ON DELETE CASCADE,name TEXT NOT NULL,mime TEXT NOT NULL,content TEXT NOT NULL,created INTEGER NOT NULL);
CREATE INDEX task_file_owner ON task_files(task);
`,
`
CREATE TABLE events(
 id TEXT PRIMARY KEY NOT NULL,title TEXT NOT NULL,description TEXT NOT NULL,location TEXT NOT NULL,
 category TEXT NOT NULL,colour TEXT NOT NULL,project TEXT REFERENCES projects(id),
 start TEXT NOT NULL,end TEXT NOT NULL,starts TEXT NOT NULL,ends TEXT NOT NULL,
 repeat_rule TEXT NOT NULL,offsets TEXT NOT NULL,created INTEGER NOT NULL,updated INTEGER NOT NULL);
CREATE INDEX event_dates ON events(start,end);
CREATE INDEX event_project ON events(project);
CREATE TABLE reminder_settings(id INTEGER PRIMARY KEY CHECK(id=1),quiet_start TEXT NOT NULL,quiet_end TEXT NOT NULL,
 morning TEXT NOT NULL,evening TEXT NOT NULL,overdue TEXT NOT NULL,lead TEXT NOT NULL);
INSERT INTO reminder_settings VALUES(1,'','','','','','Off');
CREATE TABLE notification_jobs(
 id TEXT PRIMARY KEY NOT NULL,scope TEXT NOT NULL,kind TEXT NOT NULL,record TEXT NOT NULL,day TEXT NOT NULL,
 fire INTEGER NOT NULL,nominal INTEGER NOT NULL DEFAULT 0,state TEXT NOT NULL,revision TEXT NOT NULL,snoozed INTEGER NOT NULL DEFAULT 0);
CREATE INDEX job_schedule ON notification_jobs(scope,state,fire);
CREATE TABLE notification_history(id INTEGER PRIMARY KEY,job TEXT NOT NULL REFERENCES notification_jobs(id),action TEXT NOT NULL,created INTEGER NOT NULL);
CREATE INDEX history_job ON notification_history(job);
`,
`
CREATE TABLE note_details(
 id TEXT PRIMARY KEY NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
 title TEXT NOT NULL DEFAULT '',folder TEXT NOT NULL DEFAULT '' COLLATE NOCASE,tags TEXT NOT NULL DEFAULT '',
 pinned INTEGER NOT NULL DEFAULT 0,favourite INTEGER NOT NULL DEFAULT 0,
 archived INTEGER NOT NULL DEFAULT 0,trashed INTEGER,empty_body INTEGER NOT NULL DEFAULT 0);
INSERT INTO note_details(id) SELECT id FROM entries WHERE kind='Note';
CREATE TRIGGER note_default AFTER INSERT ON entries WHEN new.kind='Note' BEGIN
 INSERT INTO note_details(id) VALUES(new.id);
END;
CREATE INDEX note_shelf ON note_details(trashed,archived,folder,pinned);
CREATE TABLE note_files(id TEXT PRIMARY KEY NOT NULL,note TEXT NOT NULL REFERENCES note_details(id) ON DELETE CASCADE,
 name TEXT NOT NULL,mime TEXT NOT NULL,content TEXT NOT NULL,created INTEGER NOT NULL);
CREATE INDEX note_file_owner ON note_files(note);
CREATE TABLE journal_entries(id TEXT PRIMARY KEY NOT NULL,day TEXT NOT NULL UNIQUE,mood TEXT NOT NULL,
 highlights TEXT NOT NULL,gratitude TEXT NOT NULL,achievements TEXT NOT NULL,reflection TEXT NOT NULL,created INTEGER NOT NULL,updated INTEGER NOT NULL);
CREATE TABLE journal_settings(id INTEGER PRIMARY KEY CHECK(id=1),locked INTEGER NOT NULL DEFAULT 0);
INSERT INTO journal_settings VALUES(1,0);
CREATE TABLE recent_searches(term TEXT PRIMARY KEY NOT NULL COLLATE NOCASE,updated INTEGER NOT NULL);
CREATE VIEW notebook AS SELECT e.id,e.created,e.updated,e.day,n.title,
 CASE WHEN n.empty_body=1 THEN '' ELSE e.body END body,n.folder,n.tags,n.pinned,n.favourite,n.archived,n.trashed
 FROM entries e JOIN note_details n ON n.id=e.id;
`,
`
CREATE TABLE habits(
 id TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL,description TEXT NOT NULL,icon TEXT NOT NULL,colour TEXT NOT NULL,
 frequency TEXT NOT NULL,weekdays INTEGER NOT NULL CHECK(weekdays BETWEEN 1 AND 127),
 target INTEGER NOT NULL CHECK(target BETWEEN 1 AND 9999),reminder TEXT NOT NULL,start TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('Active','Paused','Archived')),created INTEGER NOT NULL,updated INTEGER NOT NULL);
CREATE TABLE habit_rules(habit TEXT NOT NULL REFERENCES habits(id),day TEXT NOT NULL,mask INTEGER NOT NULL,
 target INTEGER NOT NULL,PRIMARY KEY(habit,day));
CREATE TABLE habit_logs(habit TEXT NOT NULL REFERENCES habits(id),day TEXT NOT NULL,
 amount INTEGER NOT NULL CHECK(amount>0 AND amount<=target),target INTEGER NOT NULL,updated INTEGER NOT NULL,PRIMARY KEY(habit,day));
CREATE INDEX habit_days ON habit_logs(day);
CREATE TABLE productivity_settings(id INTEGER PRIMARY KEY CHECK(id=1),appearance TEXT NOT NULL,
 pomodoro INTEGER NOT NULL,countdown INTEGER NOT NULL,short INTEGER NOT NULL,long INTEGER NOT NULL,alerts INTEGER NOT NULL);
INSERT INTO productivity_settings VALUES(1,'Number',25,45,5,15,0);
CREATE TABLE focus_sessions(id TEXT PRIMARY KEY NOT NULL,mode TEXT NOT NULL,category TEXT NOT NULL,
 task TEXT REFERENCES task_details(id) ON DELETE SET NULL,project TEXT REFERENCES projects(id) ON DELETE SET NULL,
 duration INTEGER NOT NULL CHECK(duration>=0),elapsed INTEGER NOT NULL CHECK(elapsed>=0),
 started INTEGER NOT NULL,running INTEGER,ended INTEGER,alerts INTEGER NOT NULL,round INTEGER NOT NULL);
CREATE UNIQUE INDEX one_focus_session ON focus_sessions((1)) WHERE ended IS NULL;
CREATE INDEX focus_history ON focus_sessions(started DESC);
CREATE TABLE focus_segments(id TEXT PRIMARY KEY NOT NULL,session TEXT NOT NULL REFERENCES focus_sessions(id),
 start INTEGER NOT NULL,finish INTEGER NOT NULL CHECK(finish>=start));
CREATE INDEX focus_period ON focus_segments(finish,start);
`,
`
CREATE TABLE clients(id TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL,business TEXT NOT NULL,phone TEXT NOT NULL,email TEXT NOT NULL,notes TEXT NOT NULL,status TEXT NOT NULL,updated INTEGER NOT NULL);
CREATE TABLE freelance_projects(project TEXT PRIMARY KEY NOT NULL REFERENCES projects(id),client TEXT NOT NULL REFERENCES clients(id),quote INTEGER NOT NULL CHECK(quote>=0),start TEXT NOT NULL,terms TEXT NOT NULL);
CREATE INDEX client_projects ON freelance_projects(client);
CREATE TABLE applications(project TEXT PRIMARY KEY NOT NULL REFERENCES projects(id),company TEXT NOT NULL,role TEXT NOT NULL,applied TEXT NOT NULL,url TEXT NOT NULL,contact TEXT NOT NULL,salary TEXT NOT NULL,notes TEXT NOT NULL,stage TEXT NOT NULL);
CREATE TABLE learning_goals(project TEXT PRIMARY KEY NOT NULL REFERENCES projects(id),skill TEXT NOT NULL,roadmap TEXT NOT NULL,topics TEXT NOT NULL);
CREATE TABLE learning_resources(id TEXT PRIMARY KEY NOT NULL,project TEXT NOT NULL REFERENCES learning_goals(project),title TEXT NOT NULL,url TEXT NOT NULL);
CREATE TABLE work_files(id TEXT PRIMARY KEY NOT NULL,project TEXT NOT NULL REFERENCES projects(id),name TEXT NOT NULL,mime TEXT NOT NULL,content TEXT NOT NULL,created INTEGER NOT NULL);
CREATE TABLE work_history(id INTEGER PRIMARY KEY,project TEXT NOT NULL REFERENCES projects(id),action TEXT NOT NULL,at INTEGER NOT NULL);
CREATE INDEX project_activity ON work_history(project,id);
CREATE TRIGGER work_link AFTER INSERT ON project_ledger WHEN EXISTS(SELECT 1 FROM freelance_projects WHERE project=new.project) BEGIN
 INSERT INTO work_history(project,action,at) SELECT new.project,kind||' linked · '||day,unixepoch()*1000 FROM ledger WHERE id=new.entry;
END;
CREATE TRIGGER work_unlink AFTER DELETE ON project_ledger WHEN EXISTS(SELECT 1 FROM freelance_projects WHERE project=old.project) BEGIN
 INSERT INTO work_history(project,action,at) VALUES(old.project,'Transaction removed from project',unixepoch()*1000);
END;
CREATE TRIGGER work_post AFTER UPDATE ON ledger BEGIN
 INSERT INTO work_history(project,action,at) SELECT project,new.kind||' updated · '||new.day,new.updated FROM project_ledger JOIN freelance_projects USING(project) WHERE entry=new.id;
END;
CREATE TRIGGER work_schedule AFTER INSERT ON events WHEN new.project IS NOT NULL AND EXISTS(SELECT 1 FROM work_history WHERE project=new.project) BEGIN
 INSERT INTO work_history(project,action,at) VALUES(new.project,new.category||' scheduled · '||new.start,new.created);
END;
CREATE TRIGGER work_reschedule AFTER UPDATE ON events WHEN new.project IS NOT NULL AND EXISTS(SELECT 1 FROM work_history WHERE project=new.project) BEGIN
 INSERT INTO work_history(project,action,at) VALUES(new.project,new.category||' updated · '||new.start,new.updated);
END;
CREATE TRIGGER work_cancel AFTER DELETE ON events WHEN old.project IS NOT NULL AND EXISTS(SELECT 1 FROM work_history WHERE project=old.project) BEGIN
 INSERT INTO work_history(project,action,at) VALUES(old.project,old.category||' removed · '||old.start,unixepoch()*1000);
END;
`,
`
CREATE TABLE appearance(id INTEGER PRIMARY KEY CHECK(id=1),accent TEXT NOT NULL,density TEXT NOT NULL,motion TEXT NOT NULL,balances TEXT NOT NULL,first_day TEXT NOT NULL,clock TEXT NOT NULL,widgets TEXT,backup_days INTEGER NOT NULL);
INSERT INTO appearance VALUES(1,'Terracotta','Airy','System','Visible','Monday','24-hour',NULL,7);
CREATE TABLE device_policy(id INTEGER PRIMARY KEY CHECK(id=1),pin_id TEXT NOT NULL,timeout INTEGER NOT NULL CHECK(timeout IN(0,1,5,15)),attempts INTEGER NOT NULL,retry INTEGER NOT NULL);
INSERT INTO device_policy VALUES(1,'',0,0,0);
CREATE TABLE backup_history(id TEXT PRIMARY KEY NOT NULL,created INTEGER NOT NULL,kind TEXT NOT NULL,bytes INTEGER NOT NULL);
`,
  `
CREATE TABLE local_preferences(owner TEXT PRIMARY KEY NOT NULL,settings TEXT NOT NULL);
CREATE TABLE local_avatar(owner TEXT PRIMARY KEY NOT NULL,image TEXT NOT NULL);
CREATE TABLE history_reads(id INTEGER PRIMARY KEY REFERENCES notification_history(id) ON DELETE CASCADE);
CREATE INDEX notification_history_date ON notification_history(created);
`,
];
