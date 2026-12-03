CREATE TABLE mises (
  ticket_id TEXT NOT NULL,
  jeton INTEGER NOT NULL,
  memory_id TEXT NOT NULL,
  PRIMARY KEY (ticket_id, jeton)
);

SELECT ticket_id, jeton FROM mises WHERE memory_id = 'm-2041';
