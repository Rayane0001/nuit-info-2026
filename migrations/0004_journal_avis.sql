-- Récolement: which kind of anomaly was replayed, and what the Récoleur (the room's AI) proposed,
-- kept beside the visitor's decision. Rows written before this have neither and keep their seal.
-- The kinds of anomaly are checked by the server, which knows them all: the room may learn a new one.
ALTER TABLE journal ADD COLUMN cas TEXT;
ALTER TABLE journal ADD COLUMN avis TEXT CHECK (avis IN ('acceptee', 'a_verifier'));
