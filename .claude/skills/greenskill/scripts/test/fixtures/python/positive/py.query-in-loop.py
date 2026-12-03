def load_items(conn, ids):
    rows = []
    for item_id in ids:
        cursor = conn.execute(
            "SELECT name FROM items WHERE id = ?",
            (item_id,),
        )
        rows.append(cursor.fetchone())
    return rows
