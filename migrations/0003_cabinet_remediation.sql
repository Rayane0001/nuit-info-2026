ALTER TABLE cabinet ADD COLUMN ai_started_at INTEGER;

-- Existing visits with recorded AI activity retain their running clock.
UPDATE cabinet SET ai_started_at = (SELECT started_at FROM tickets WHERE id = ticket_id)
WHERE EXISTS (SELECT 1 FROM cabinet_activite WHERE cabinet_activite.ticket_id = cabinet.ticket_id);

CREATE INDEX propositions_expiration ON propositions(expires_at);

CREATE TRIGGER cabinet_decision AFTER UPDATE OF statut ON propositions
WHEN OLD.statut = 'en_attente' AND NEW.statut IN ('approuvee', 'refusee', 'caduque')
BEGIN
	INSERT INTO mises (ticket_id, jeton, memory_id, source, created_at)
	SELECT NEW.ticket_id, NEW.jeton, NEW.memory_id, 'ia', CAST(unixepoch('subsec') * 1000 AS INTEGER)
	WHERE NEW.statut = 'approuvee';

	INSERT INTO cabinet_activite (ticket_id, at, outil, resume)
	VALUES (NEW.ticket_id, CAST(unixepoch('subsec') * 1000 AS INTEGER), 'decision_cabinet',
		CASE NEW.statut WHEN 'approuvee' THEN 'Mise approuvée.'
			WHEN 'refusee' THEN 'Proposition refusée.' ELSE 'Proposition caduque.' END);
END;
