CREATE TABLE tickets (
	id TEXT PRIMARY KEY,
	source TEXT NOT NULL CHECK (source IN ('humain', 'ia')),
	started_at INTEGER NOT NULL
);

-- The primary key is the idempotency rule: one mise per (ticket, jeton), three jetons max.
CREATE TABLE mises (
	ticket_id TEXT NOT NULL REFERENCES tickets (id),
	jeton INTEGER NOT NULL CHECK (jeton BETWEEN 1 AND 3),
	memory_id TEXT NOT NULL,
	source TEXT NOT NULL CHECK (source IN ('humain', 'ia')),
	created_at INTEGER NOT NULL,
	PRIMARY KEY (ticket_id, jeton)
);

-- Polled every 5 s: reading 14 rows instead of scanning every mise keeps D1's free row budget.
CREATE TABLE totals (
	memory_id TEXT NOT NULL,
	source TEXT NOT NULL,
	n INTEGER NOT NULL,
	PRIMARY KEY (memory_id, source)
);

CREATE TRIGGER mises_total AFTER INSERT ON mises BEGIN
	INSERT INTO totals (memory_id, source, n) VALUES (NEW.memory_id, NEW.source, 1)
	ON CONFLICT (memory_id, source) DO UPDATE SET n = n + 1;
END;

-- Récolement: append-only, hash-chained; a correction is a contra-entry, never a deletion.
CREATE TABLE journal (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	mise_ref TEXT NOT NULL,
	decision TEXT NOT NULL CHECK (decision IN ('acceptee', 'a_verifier')),
	motif TEXT NOT NULL,
	prev_hash TEXT NOT NULL,
	hash TEXT NOT NULL,
	created_at INTEGER NOT NULL
);
