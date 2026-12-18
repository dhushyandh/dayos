"""Host SQLCipher smoke test. Install sqlcipher3-binary==0.6.0 separately."""
from pathlib import Path
from tempfile import TemporaryDirectory
import secrets
import sqlcipher3 as sql

ddl, upgrade, plans, tasks, calendar, knowledge, productivity, work, integration, local = Path('src/core/migrations.ts').read_text().split(chr(96))[1::2]
key = secrets.token_hex(32)
with TemporaryDirectory() as folder:
    path = Path(folder) / 'test.db'

    def connect(secret):
        db = sql.connect(str(path))
        db.execute(f"""PRAGMA key = "x'{secret}'";""")
        return db

    db = connect(key)
    print(db.execute('PRAGMA cipher_version').fetchone())
    db.executescript("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; BEGIN;" + ddl + "PRAGMA user_version=1; COMMIT;")
    db.execute("INSERT INTO profile VALUES ('p',0,0,'secret-name','INR','System','[]',0)")
    db.execute("INSERT INTO accounts VALUES ('a',0,0,'p','Cash','Cash','INR',100)")
    db.commit()
    db.executescript('BEGIN;' + upgrade + 'PRAGMA user_version=2;COMMIT;')
    db.execute("INSERT INTO ledger VALUES ('t',0,0,'Expense',15,'a',NULL,NULL,'Cash','2026-12-16','12:00','test','')")
    db.commit()
    db.executescript('BEGIN;' + plans + 'PRAGMA user_version=3;COMMIT;')
    db.execute("INSERT INTO entries VALUES('legacy',1,2,'p','Task','workshop','2026-12-18',1)")
    db.execute("INSERT INTO entries VALUES('memo',1,2,'p','Note','agenda','2026-12-17',0)")
    db.commit()
    db.executescript("BEGIN;" + tasks + "PRAGMA user_version=4;COMMIT;")
    db.execute("INSERT INTO projects VALUES('pr','Studio','','Work','','Normal','Clay','Folder','Active',1,2)")
    db.execute("UPDATE task_details SET project='pr',priority='High' WHERE id='legacy'")
    db.execute("INSERT INTO subtasks VALUES('step','legacy','check',1,0,1,2)")
    db.commit()
    db.executescript("BEGIN;" + calendar + "PRAGMA user_version=5;COMMIT;")
    db.execute("INSERT INTO task_notes VALUES('legacy','memo')")
    db.execute("INSERT INTO project_notes VALUES('pr','memo')")
    db.commit()
    db.executescript("BEGIN;" + knowledge + "PRAGMA user_version=6;COMMIT;")
    db.execute("INSERT INTO journal_entries VALUES('j','2026-12-15','Good','','','','private-reflection',3,3)")
    db.commit()
    db.executescript("BEGIN;" + productivity + "PRAGMA user_version=7;COMMIT;")
    db.execute("INSERT INTO focus_sessions VALUES('timer','Countdown','Study','legacy','pr',60000,15000,1,NULL,NULL,0,0)")
    db.commit()
    db.executescript("BEGIN;" + work + "PRAGMA user_version=8;COMMIT;")
    db.execute("INSERT INTO clients VALUES('client','private-client','','','','','Active',1)")
    db.execute("INSERT INTO freelance_projects VALUES('pr','client',3500,'2026-12-15','')")
    db.commit()
    db.executescript('BEGIN;' + integration + 'PRAGMA user_version=9;COMMIT;')
    db.executescript('BEGIN;' + local + 'PRAGMA user_version=10;COMMIT;')
    db.close()
    assert b'private-client' not in path.read_bytes()
    assert b'private-reflection' not in path.read_bytes()
    assert b'secret-name' not in path.read_bytes()
    assert not path.read_bytes().startswith(b'SQLite format')
    db = connect(secrets.token_hex(32))
    try:
        db.execute('SELECT * FROM profile').fetchall()
    except sql.DatabaseError:
        pass
    else:
        raise AssertionError('Wrong key opened the database')
    finally:
        db.close()
    db = connect(key)
    assert db.execute('SELECT name FROM profile').fetchone() == ('secret-name',)
    assert db.execute('PRAGMA user_version').fetchone()==(10,)
    assert db.execute("SELECT name,quote FROM clients JOIN freelance_projects ON clients.id=client").fetchone()==('private-client',3500)
    assert db.execute("SELECT task,project,elapsed,running FROM focus_sessions WHERE ended IS NULL").fetchone()==('legacy','pr',15000,None)
    assert db.execute("SELECT n.id,n.body,t.task,p.project FROM notebook n JOIN task_notes t ON t.note=n.id JOIN project_notes p ON p.note=n.id").fetchone()==("memo","agenda","legacy","pr")
    assert db.execute("SELECT reflection FROM journal_entries").fetchone()==("private-reflection",)
    assert db.execute('SELECT opening, archived FROM accounts').fetchone()==(100,0)
    assert db.execute('SELECT id,due,completed FROM task_details').fetchall()==[('legacy','2026-12-18',2)]
    assert db.execute("SELECT name,d.priority,done FROM projects p JOIN task_details d ON d.project=p.id JOIN subtasks s ON s.task=d.id").fetchone()==("Studio","High",1)
    assert db.execute("SELECT count(*) FROM entry_search WHERE entry_search MATCH 'agenda OR workshop'").fetchone()==(2,)
    assert db.execute('PRAGMA foreign_key_check').fetchall()==[]
    assert db.execute('SELECT delta FROM postings').fetchone()==(-15,)
    assert db.execute('PRAGMA quick_check').fetchone() == ('ok',)
    db.close()
    print('PASS encrypted file, wrong-key refusal, keyed reopen, integrity')
