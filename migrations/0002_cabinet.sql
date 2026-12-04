CREATE TABLE cabinet (
	ticket_id TEXT PRIMARY KEY NOT NULL REFERENCES tickets(id),
	owner_hash TEXT NOT NULL
);

CREATE TABLE propositions (
	id TEXT PRIMARY KEY NOT NULL,
	ticket_id TEXT NOT NULL REFERENCES cabinet(ticket_id),
	jeton INTEGER NOT NULL CHECK (jeton BETWEEN 1 AND 3),
	memory_id TEXT NOT NULL,
	motif TEXT NOT NULL,
	empreinte TEXT NOT NULL,
	statut TEXT NOT NULL DEFAULT 'en_attente'
		CHECK (statut IN ('en_attente', 'approuvee', 'refusee', 'expiree', 'caduque')),
	raison TEXT,
	created_at INTEGER NOT NULL,
	expires_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX propositions_jeton ON propositions(ticket_id, jeton) WHERE statut = 'en_attente';
CREATE INDEX propositions_visite ON propositions(ticket_id, created_at DESC);

CREATE TABLE cabinet_activite (
	id INTEGER PRIMARY KEY,
	ticket_id TEXT NOT NULL REFERENCES cabinet(ticket_id),
	at INTEGER NOT NULL,
	outil TEXT NOT NULL,
	resume TEXT NOT NULL CHECK (length(resume) <= 200)
);

CREATE INDEX cabinet_activite_visite ON cabinet_activite(ticket_id, id DESC);

CREATE TRIGGER cabinet_activite_50 AFTER INSERT ON cabinet_activite BEGIN
	DELETE FROM cabinet_activite WHERE ticket_id = NEW.ticket_id AND id IN (
		SELECT id FROM cabinet_activite WHERE ticket_id = NEW.ticket_id
		ORDER BY id DESC LIMIT -1 OFFSET 50
	);
END;
