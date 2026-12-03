FOR ticket IN SELECT id FROM tickets LOOP
  SELECT jeton, memory_id FROM mises WHERE id = ticket.id;
END LOOP;
