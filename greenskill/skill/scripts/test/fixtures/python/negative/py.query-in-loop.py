def load_items(conn, ids):
    placeholders = ",".join("?" for _ in ids)
    cursor = conn.execute(
        f"SELECT name FROM items WHERE id IN ({placeholders})",
        ids,
    )
    for row in cursor:
        yield row
