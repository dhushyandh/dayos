"""Run the app's actual DDL with stock SQLite. This does not test SQLCipher."""
import sqlite3, tempfile, pathlib
ddl = pathlib.Path('src/core/migrations.ts').read_text().split(chr(96))[1]
with tempfile.TemporaryDirectory() as d:
    path = d + '/test.db'
    db = sqlite3.connect(path)
    db.execute('pragma foreign_keys=on')
    assert db.execute('pragma journal_mode=wal').fetchone()==('wal',)
    db.executescript('BEGIN;'+ddl+'PRAGMA user_version=1; COMMIT;')
    insert = """INSERT INTO profile VALUES('p',0,0,'Sam','INR','Dark','[]',0)"""
    try:
        with db:
            db.execute(insert)
            db.execute("INSERT INTO accounts VALUES('a',0,0,'wrong','Cash','Cash','INR',5)")
    except sqlite3.IntegrityError:
        pass
    assert not db.execute('SELECT * FROM profile').fetchall()
    with db:
        db.execute(insert)
        db.execute("INSERT INTO accounts VALUES('a',0,0,'p','Cash','Cash','INR',99999999999999)")
        db.execute("INSERT INTO entries VALUES('n',0,0,'p','Note','tea','2026-12-15',0)")
        def matches(term):
            return db.execute('SELECT count(*) FROM entry_search WHERE entry_search MATCH ?', (term,)).fetchone()[0]
        assert matches('tea')==1
        db.execute("UPDATE entries SET body='coffee'")
        assert matches('tea')==0 and matches('coffee')==1
        db.execute('DELETE FROM entries')
        assert matches('coffee')==0
    db.close()
    db = sqlite3.connect(path)
    assert db.execute('PRAGMA user_version').fetchone()==(1,)
    assert db.execute('SELECT theme,opening FROM profile JOIN accounts ON accounts.profile=profile.id').fetchone()==('Dark',99999999999999)
    assert db.execute('PRAGMA quick_check').fetchone()==('ok',)
    db.close()
    print('PASS WAL, migration, atomic rollback, FK, FTS5 triggers, reopen, precision, preferences, integrity')
