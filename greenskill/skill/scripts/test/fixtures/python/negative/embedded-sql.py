def item(conn, item_id):
    return conn.execute(
        r"SELECT name FROM items WHERE id = ?",
        (item_id,),
    ).fetchone()
